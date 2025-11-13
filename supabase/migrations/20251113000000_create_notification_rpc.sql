-- Create a secure RPC function for creating notifications
-- Migration: 20251113000000_create_notification_rpc.sql

-- Function to create notifications securely
CREATE OR REPLACE FUNCTION create_notification_secure(
  p_user_id UUID,        -- recipient user_id
  p_type TEXT,           -- notification type: 'follow' | 'like' | 'comment' | 'remix'
  p_actor_id UUID,       -- actor (user performing action)
  p_recipe_id UUID DEFAULT NULL,  -- recipe involved (for like, comment, remix)
  p_comment_id UUID DEFAULT NULL   -- comment involved (for comment notifications)
)
RETURNS JSONB AS $$
DECLARE
  notification_record JSONB;
  result_id UUID;
BEGIN
  -- Validate required parameters
  IF p_user_id IS NULL OR p_type IS NULL OR p_actor_id IS NULL THEN
    RAISE EXCEPTION 'Missing required parameters: user_id, type, and actor_id are required';
  END IF;

  -- Validate notification type
  IF p_type NOT IN ('follow', 'like', 'comment', 'remix') THEN
    RAISE EXCEPTION 'Invalid notification type: %', p_type;
  END IF;

  -- Don't create notification if user is acting on their own content
  IF p_user_id = p_actor_id THEN
    RETURN NULL;
  END IF;

  -- Validate that the actor is the authenticated user
  -- This is critical for security - only the authenticated user can create notifications on their behalf
  IF auth.uid() != p_actor_id THEN
    RAISE EXCEPTION 'Unauthorized: actor_id must match authenticated user';
  END IF;

  -- Insert the notification
  INSERT INTO public.notifications (
    user_id,
    type,
    actor_id,
    recipe_id,
    comment_id
  )
  VALUES (
    p_user_id,
    p_type,  -- Type is VARCHAR with CHECK constraint
    p_actor_id,
    p_recipe_id,
    p_comment_id
  )
  RETURNING id INTO result_id;

  -- Get the enriched notification data
  SELECT jsonb_build_object(
    'id', n.id,
    'user_id', n.user_id,
    'type', n.type,
    'actor_id', n.actor_id,
    'recipe_id', n.recipe_id,
    'comment_id', n.comment_id,
    'is_read', n.is_read,
    'created_at', n.created_at,
    'updated_at', n.updated_at,
    'actor_username', u.username,
    'actor_display_name', u.display_name,
    'actor_avatar_url', u.avatar_url,
    'recipe_title', r.title
  ) INTO notification_record
  FROM public.notifications n
  LEFT JOIN public.users u ON u.id = n.actor_id
  LEFT JOIN public.recipes r ON r.id = n.recipe_id
  WHERE n.id = result_id;

  RETURN notification_record;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION create_notification_secure(UUID, TEXT, UUID, UUID, UUID) TO authenticated;

-- Add comment
COMMENT ON FUNCTION create_notification_secure(UUID, TEXT, UUID, UUID, UUID) IS 'Securely creates notifications with proper authentication validation';
