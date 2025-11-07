-- User preference controls table for FYP filtering and ranking
CREATE TABLE IF NOT EXISTS public.user_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  
  -- Content filtering
  muted_ingredients TEXT[] DEFAULT '{}'::text[] NOT NULL,
  muted_cuisines TEXT[] DEFAULT '{}'::text[] NOT NULL,
  muted_creators UUID[] DEFAULT '{}'::uuid[] NOT NULL,
  
  -- Blocked content
  blocked_recipes UUID[] DEFAULT '{}'::uuid[] NOT NULL,
  
  -- Engagement preferences
  exploration_mode_enabled BOOLEAN DEFAULT true,
  diversity_preference TEXT DEFAULT 'balanced', -- 'high', 'balanced', 'low'
  
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  
  UNIQUE(user_id)
);

CREATE INDEX IF NOT EXISTS user_preferences_user_id_idx ON public.user_preferences(user_id);
CREATE INDEX IF NOT EXISTS user_preferences_muted_ingredients_idx ON public.user_preferences USING GIN(muted_ingredients);
CREATE INDEX IF NOT EXISTS user_preferences_muted_cuisines_idx ON public.user_preferences USING GIN(muted_cuisines);
CREATE INDEX IF NOT EXISTS user_preferences_muted_creators_idx ON public.user_preferences USING GIN(muted_creators);

-- Enable RLS
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own preferences"
  ON public.user_preferences
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own preferences"
  ON public.user_preferences
  FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Authenticated users can create preferences"
  ON public.user_preferences
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Trigger to update updated_at
CREATE TRIGGER update_user_preferences_updated_at
  BEFORE UPDATE ON public.user_preferences
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Add comments
COMMENT ON TABLE public.user_preferences IS 'User-controlled FYP preferences: muted content, blocked creators, exploration settings';
COMMENT ON COLUMN public.user_preferences.muted_ingredients IS 'Array of ingredient names user wants to see less of';
COMMENT ON COLUMN public.user_preferences.muted_cuisines IS 'Array of cuisine/style preferences user wants to see less of';
COMMENT ON COLUMN public.user_preferences.muted_creators IS 'Array of creator IDs user wants to see less from';
COMMENT ON COLUMN public.user_preferences.blocked_recipes IS 'Array of recipe IDs explicitly blocked/hidden by user';
COMMENT ON COLUMN public.user_preferences.exploration_mode_enabled IS 'Whether to include exploration/long-tail content in FYP';
COMMENT ON COLUMN public.user_preferences.diversity_preference IS 'Controls how much diversity vs. personalization in feed';




