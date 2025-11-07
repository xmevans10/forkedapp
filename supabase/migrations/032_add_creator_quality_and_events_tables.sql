-- Creator quality metrics table for FYP ranking
CREATE TABLE IF NOT EXISTS public.creator_quality (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  
  -- Engagement quality
  avg_save_rate NUMERIC DEFAULT 0,
  avg_remix_rate NUMERIC DEFAULT 0,
  avg_engagement_rate NUMERIC DEFAULT 0,
  
  -- Integrity signals
  report_rate NUMERIC DEFAULT 0,
  average_report_resolution_days INTEGER,
  
  -- Originality
  originality_score NUMERIC DEFAULT 1.0,
  repost_count INTEGER DEFAULT 0,
  
  -- Creator health
  recipes_count INTEGER DEFAULT 0,
  followers_count INTEGER DEFAULT 0,
  retention_rate NUMERIC DEFAULT 0,
  
  -- Trustworthiness
  is_verified BOOLEAN DEFAULT false,
  banned_until TIMESTAMPTZ,
  
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  
  UNIQUE(creator_id)
);

CREATE INDEX IF NOT EXISTS creator_quality_creator_id_idx ON public.creator_quality(creator_id);
CREATE INDEX IF NOT EXISTS creator_quality_engagement_rate_idx ON public.creator_quality(avg_engagement_rate DESC);
CREATE INDEX IF NOT EXISTS creator_quality_report_rate_idx ON public.creator_quality(report_rate);
CREATE INDEX IF NOT EXISTS creator_quality_verified_idx ON public.creator_quality(is_verified) WHERE is_verified = true;

-- Enable RLS
ALTER TABLE public.creator_quality ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Creator quality is viewable by everyone"
  ON public.creator_quality
  FOR SELECT
  USING (true);

-- Engagement events log table for FYP signals
CREATE TABLE IF NOT EXISTS public.engagement_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  recipe_id UUID REFERENCES public.recipes(id) ON DELETE CASCADE,
  
  event_type TEXT NOT NULL, -- 'impression', 'dwell', 'save', 'like', 'cook', 'cart', 'feedback', 'hide', 'report'
  event_data JSONB, -- Store detailed event info
  
  -- Timing signals
  dwell_time_ms INTEGER,
  feed_position INTEGER,
  feed_tab TEXT,
  
  -- Feedback signals
  satisfaction_rating INTEGER, -- 1-5
  cook_completed_at TIMESTAMPTZ,
  
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS engagement_events_user_id_idx ON public.engagement_events(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS engagement_events_recipe_id_idx ON public.engagement_events(recipe_id, created_at DESC);
CREATE INDEX IF NOT EXISTS engagement_events_type_idx ON public.engagement_events(event_type);
CREATE INDEX IF NOT EXISTS engagement_events_created_at_idx ON public.engagement_events(created_at DESC);

-- Enable RLS
ALTER TABLE public.engagement_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own engagement events"
  ON public.engagement_events
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Authenticated users can create engagement events"
  ON public.engagement_events
  FOR INSERT
  WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

-- Trigger to update creator_quality updated_at
CREATE TRIGGER update_creator_quality_updated_at
  BEFORE UPDATE ON public.creator_quality
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Add comments
COMMENT ON TABLE public.creator_quality IS 'Aggregated quality and engagement metrics for creators, updated nightly';
COMMENT ON TABLE public.engagement_events IS 'Raw engagement events for FYP algorithm training and personalization';
COMMENT ON COLUMN public.engagement_events.event_type IS 'Type of engagement: impression, dwell, save, like, cook, cart, feedback, hide, report';
COMMENT ON COLUMN public.engagement_events.satisfaction_rating IS 'Post-cook satisfaction feedback (1-5)';




