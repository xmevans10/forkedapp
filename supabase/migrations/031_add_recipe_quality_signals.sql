-- Add recipe quality and engagement signals for FYP ranking
-- This migration adds fields to recipes table for quality scoring and engagement tracking

ALTER TABLE public.recipes 
ADD COLUMN IF NOT EXISTS health_score NUMERIC DEFAULT 0 NOT NULL;

ALTER TABLE public.recipes 
ADD COLUMN IF NOT EXISTS seasonality TEXT;

ALTER TABLE public.recipes 
ADD COLUMN IF NOT EXISTS ingredient_count INTEGER;

ALTER TABLE public.recipes 
ADD COLUMN IF NOT EXISTS required_equipment TEXT[] DEFAULT '{}'::text[] NOT NULL;

ALTER TABLE public.recipes 
ADD COLUMN IF NOT EXISTS claimed_cook_time INTEGER;

-- Engagement cache (updated nightly for performance)
ALTER TABLE public.recipes 
ADD COLUMN IF NOT EXISTS cached_likes_count BIGINT DEFAULT 0 NOT NULL;

ALTER TABLE public.recipes 
ADD COLUMN IF NOT EXISTS cached_remixes_count BIGINT DEFAULT 0 NOT NULL;

ALTER TABLE public.recipes 
ADD COLUMN IF NOT EXISTS cached_saves_count BIGINT DEFAULT 0 NOT NULL;

ALTER TABLE public.recipes 
ADD COLUMN IF NOT EXISTS cached_views_count BIGINT DEFAULT 0 NOT NULL;

ALTER TABLE public.recipes 
ADD COLUMN IF NOT EXISTS last_engagement_cache_at TIMESTAMPTZ;

-- Integrity signals
ALTER TABLE public.recipes 
ADD COLUMN IF NOT EXISTS report_count INTEGER DEFAULT 0 NOT NULL;

ALTER TABLE public.recipes 
ADD COLUMN IF NOT EXISTS safety_flags TEXT[] DEFAULT '{}'::text[] NOT NULL;

ALTER TABLE public.recipes 
ADD COLUMN IF NOT EXISTS originality_score NUMERIC DEFAULT 1.0 NOT NULL;

-- Recency signal
ALTER TABLE public.recipes 
ADD COLUMN IF NOT EXISTS engagement_decay_last_updated_at TIMESTAMPTZ;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS recipes_health_score_idx ON public.recipes(health_score DESC) WHERE is_public = true;
CREATE INDEX IF NOT EXISTS recipes_seasonality_idx ON public.recipes(seasonality) WHERE is_public = true;
CREATE INDEX IF NOT EXISTS recipes_skill_level_idx ON public.recipes(difficulty) WHERE is_public = true;
CREATE INDEX IF NOT EXISTS recipes_cached_likes_idx ON public.recipes(cached_likes_count DESC) WHERE is_public = true;
CREATE INDEX IF NOT EXISTS recipes_originality_idx ON public.recipes(originality_score DESC);
CREATE INDEX IF NOT EXISTS recipes_report_count_idx ON public.recipes(report_count);

-- Add comments
COMMENT ON COLUMN public.recipes.health_score IS 'Estimated health score based on ingredients (0-100)';
COMMENT ON COLUMN public.recipes.seasonality IS 'Seasonal tag (e.g., spring, summer, fall, winter)';
COMMENT ON COLUMN public.recipes.ingredient_count IS 'Number of ingredients in the recipe';
COMMENT ON COLUMN public.recipes.required_equipment IS 'Array of required cooking equipment';
COMMENT ON COLUMN public.recipes.claimed_cook_time IS 'Cook time claimed by creator for integrity checking';
COMMENT ON COLUMN public.recipes.cached_likes_count IS 'Cached like count updated nightly for performance';
COMMENT ON COLUMN public.recipes.cached_remixes_count IS 'Cached remix count updated nightly';
COMMENT ON COLUMN public.recipes.cached_saves_count IS 'Cached save count updated nightly';
COMMENT ON COLUMN public.recipes.cached_views_count IS 'Cached view count updated nightly';
COMMENT ON COLUMN public.recipes.last_engagement_cache_at IS 'Timestamp of last engagement cache update';
COMMENT ON COLUMN public.recipes.report_count IS 'Number of user reports for quality/safety';
COMMENT ON COLUMN public.recipes.safety_flags IS 'Array of safety/integrity flags (spam, duplicate, misleading, ai-generated)';
COMMENT ON COLUMN public.recipes.originality_score IS 'Score indicating originality vs. reposts (0-1)';
COMMENT ON COLUMN public.recipes.engagement_decay_last_updated_at IS 'Timestamp for engagement decay calculation in ranking';




