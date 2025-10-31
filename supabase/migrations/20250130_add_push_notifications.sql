-- Add push notification support
-- Migration: 20250130_add_push_notifications.sql

-- Create device_tokens table to store push notification tokens
CREATE TABLE IF NOT EXISTS public.device_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  platform TEXT NOT NULL CHECK (platform IN ('ios', 'android')),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Create notification_preferences table for user settings
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE UNIQUE,
  push_enabled BOOLEAN DEFAULT true NOT NULL,
  likes_enabled BOOLEAN DEFAULT true NOT NULL,
  comments_enabled BOOLEAN DEFAULT true NOT NULL,
  follows_enabled BOOLEAN DEFAULT true NOT NULL,
  remixes_enabled BOOLEAN DEFAULT true NOT NULL,
  recipe_ready_enabled BOOLEAN DEFAULT true NOT NULL,
  weekly_digest_enabled BOOLEAN DEFAULT false NOT NULL,
  quiet_hours_start TIME,
  quiet_hours_end TIME,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS device_tokens_user_id_idx ON public.device_tokens(user_id);
CREATE INDEX IF NOT EXISTS device_tokens_platform_idx ON public.device_tokens(platform);
CREATE INDEX IF NOT EXISTS device_tokens_token_idx ON public.device_tokens(token);

CREATE INDEX IF NOT EXISTS notification_preferences_user_id_idx ON public.notification_preferences(user_id);

-- Row Level Security policies for device_tokens
ALTER TABLE public.device_tokens ENABLE ROW LEVEL SECURITY;

-- Users can only view/modify their own device tokens
CREATE POLICY "Users can view own device tokens"
  ON public.device_tokens
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own device tokens"
  ON public.device_tokens
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own device tokens"
  ON public.device_tokens
  FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own device tokens"
  ON public.device_tokens
  FOR DELETE
  USING (auth.uid() = user_id);

-- System can read device tokens for sending notifications
CREATE POLICY "System can read device tokens for notifications"
  ON public.device_tokens
  FOR SELECT
  USING (true);

-- Row Level Security policies for notification_preferences
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

-- Users can only view/modify their own preferences
CREATE POLICY "Users can view own notification preferences"
  ON public.notification_preferences
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own notification preferences"
  ON public.notification_preferences
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own notification preferences"
  ON public.notification_preferences
  FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own notification preferences"
  ON public.notification_preferences
  FOR DELETE
  USING (auth.uid() = user_id);

-- Function to get notification preferences with defaults
CREATE OR REPLACE FUNCTION get_notification_preferences(p_user_id UUID)
RETURNS TABLE (
  push_enabled BOOLEAN,
  likes_enabled BOOLEAN,
  comments_enabled BOOLEAN,
  follows_enabled BOOLEAN,
  remixes_enabled BOOLEAN,
  recipe_ready_enabled BOOLEAN,
  weekly_digest_enabled BOOLEAN,
  quiet_hours_start TIME,
  quiet_hours_end TIME
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    COALESCE(np.push_enabled, true),
    COALESCE(np.likes_enabled, true),
    COALESCE(np.comments_enabled, true),
    COALESCE(np.follows_enabled, true),
    COALESCE(np.remixes_enabled, true),
    COALESCE(np.recipe_ready_enabled, true),
    COALESCE(np.weekly_digest_enabled, false),
    np.quiet_hours_start,
    np.quiet_hours_end
  FROM (
    SELECT p_user_id as user_id
  ) u
  LEFT JOIN public.notification_preferences np ON np.user_id = u.user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if user should receive notification of specific type
CREATE OR REPLACE FUNCTION should_send_notification(
  p_user_id UUID,
  p_notification_type TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
  result BOOLEAN := false;
  push_enabled BOOLEAN := true;
  type_enabled BOOLEAN := true;
  current_time TIME;
  quiet_start TIME;
  quiet_end TIME;
BEGIN
  -- Get user preferences
  SELECT
    gnp.push_enabled,
    CASE
      WHEN p_notification_type = 'like' THEN gnp.likes_enabled
      WHEN p_notification_type = 'comment' THEN gnp.comments_enabled
      WHEN p_notification_type = 'follow' THEN gnp.follows_enabled
      WHEN p_notification_type = 'remix' THEN gnp.remixes_enabled
      WHEN p_notification_type = 'recipe_ready' THEN gnp.recipe_ready_enabled
      WHEN p_notification_type = 'weekly_digest' THEN gnp.weekly_digest_enabled
      ELSE true
    END,
    gnp.quiet_hours_start,
    gnp.quiet_hours_end
  INTO push_enabled, type_enabled, quiet_start, quiet_end
  FROM get_notification_preferences(p_user_id) gnp;

  -- Check if push notifications are enabled
  IF NOT push_enabled THEN
    RETURN false;
  END IF;

  -- Check if this notification type is enabled
  IF NOT type_enabled THEN
    RETURN false;
  END IF;

  -- Check quiet hours
  IF quiet_start IS NOT NULL AND quiet_end IS NOT NULL THEN
    current_time := CURRENT_TIME;
    IF quiet_start < quiet_end THEN
      -- Same day quiet hours (e.g., 10 PM to 8 AM)
      IF current_time >= quiet_start AND current_time <= quiet_end THEN
        RETURN false;
      END IF;
    ELSE
      -- Overnight quiet hours (e.g., 10 PM to 8 AM next day)
      IF current_time >= quiet_start OR current_time <= quiet_end THEN
        RETURN false;
      END IF;
    END IF;
  END IF;

  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to clean up old/invalid device tokens
CREATE OR REPLACE FUNCTION cleanup_device_tokens()
RETURNS INTEGER AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  -- Delete tokens older than 90 days that haven't been updated
  DELETE FROM public.device_tokens
  WHERE updated_at < NOW() - INTERVAL '90 days';

  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create analytics_events table for push notification tracking
CREATE TABLE IF NOT EXISTS public.analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  event_data JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Indexes for analytics performance
CREATE INDEX IF NOT EXISTS analytics_events_user_id_idx ON public.analytics_events(user_id);
CREATE INDEX IF NOT EXISTS analytics_events_event_type_idx ON public.analytics_events(event_type);
CREATE INDEX IF NOT EXISTS analytics_events_created_at_idx ON public.analytics_events(created_at DESC);

-- Row Level Security for analytics
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;

-- Users can only view their own analytics events
CREATE POLICY "Users can view own analytics events"
  ON public.analytics_events
  FOR SELECT
  USING (auth.uid() = user_id);

-- System can create analytics events
CREATE POLICY "System can create analytics events"
  ON public.analytics_events
  FOR INSERT
  WITH CHECK (true);

-- Function to clean up old analytics events (keep last 30 days)
CREATE OR REPLACE FUNCTION cleanup_analytics_events()
RETURNS INTEGER AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  -- Delete events older than 30 days
  DELETE FROM public.analytics_events
  WHERE created_at < NOW() - INTERVAL '30 days';

  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
