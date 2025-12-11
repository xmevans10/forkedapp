-- Update quota model to unified recipe package (text+image together)
-- Free: 3 per rolling 24 hours
-- Premium: 75 per billing period (aligned with Superwall/Stripe)
-- Unlimited: unlimited

-- Create recipe_generations table for precise usage tracking
-- This enables rolling 24h windows for free users and period-aligned counting for premium
CREATE TABLE IF NOT EXISTS public.recipe_generations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  feature TEXT NOT NULL DEFAULT 'recipe_package' -- Always 'recipe_package' for unified tracking
);

-- Add index for efficient rolling window queries
CREATE INDEX IF NOT EXISTS idx_recipe_generations_user_created
ON public.recipe_generations(user_id, created_at DESC);

-- Enable RLS
ALTER TABLE public.recipe_generations ENABLE ROW LEVEL SECURITY;

-- Policy: users can only see their own generations
CREATE POLICY "Users can view own recipe generations" ON public.recipe_generations
  FOR SELECT USING (auth.uid() = user_id);

-- Policy: system can insert generations (via RPCs)
CREATE POLICY "System can insert recipe generations" ON public.recipe_generations
  FOR INSERT WITH CHECK (true);

-- Migrate existing usage_logs data to recipe_generations
-- Only migrate recipe_generated events, ignore image_generated (they're now unified)
INSERT INTO public.recipe_generations (user_id, created_at, feature)
SELECT
  user_id,
  created_at,
  'recipe_package'::TEXT
FROM usage_logs
WHERE event_type = 'recipe_generated'
  AND created_at > NOW() - INTERVAL '90 days'; -- Only recent data to avoid bloat

-- Update check_and_consume_usage RPC for unified recipe package model
CREATE OR REPLACE FUNCTION public.check_and_consume_usage(
  p_user_id UUID,
  p_feature TEXT DEFAULT 'recipe_package',
  p_cost INT DEFAULT 1,
  p_return_extended BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_entitlement RECORD;
  v_usage_count INT := 0;
  v_limit INT;
  v_ok BOOLEAN := FALSE;
  v_exhausted BOOLEAN := FALSE;
  v_period_start TIMESTAMPTZ;
  v_period_end TIMESTAMPTZ;
BEGIN
  -- Validate inputs
  IF p_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'invalid_input',
      'feature', p_feature,
      'recipes_remaining', null,
      'exhausted', false,
      'period_end', null
    );
  END IF;

  -- Get user entitlement
  SELECT * INTO v_entitlement
  FROM public.user_entitlements
  WHERE user_id = p_user_id;

  -- Create default free tier if no entitlement exists
  IF v_entitlement IS NULL THEN
    INSERT INTO public.user_entitlements (
      user_id,
      tier,
      recipes_quota,
      images_quota,
      unlimited_images,
      current_period_start,
      current_period_end
    )
    VALUES (
      p_user_id,
      'free',
      3, -- 3 per calendar day
      3, -- unused but set for compatibility
      true, -- unlimited images (but limited by recipe quota)
      NOW(), -- calendar day, not used for free
      NOW() + INTERVAL '24 hours' -- placeholder
    )
    RETURNING * INTO v_entitlement;
  END IF;

  -- Normalize tier names (pro -> premium for backward compatibility)
  DECLARE
    normalized_tier TEXT := v_entitlement.tier;
  BEGIN
    IF v_entitlement.tier = 'pro' THEN
      normalized_tier := 'premium';
    END IF;
  END;

  -- Determine usage counting window and limits based on tier
  IF normalized_tier = 'unlimited' THEN
    -- Unlimited: no limits, no counting needed
    v_limit := 999999;
    v_ok := TRUE;
  ELSIF normalized_tier = 'premium' THEN
    -- Premium: 75 per billing period (aligned with entitlement period)
    v_period_start := v_entitlement.current_period_start;
    v_period_end := v_entitlement.current_period_end;
    v_limit := 75;

    -- Count generations in current period
    SELECT COUNT(*) INTO v_usage_count
    FROM public.recipe_generations
    WHERE user_id = p_user_id
      AND created_at >= v_period_start
      AND created_at < v_period_end;
  ELSE
    -- Free: 3 per calendar day
    v_limit := 3;
    v_period_start := date_trunc('day', NOW());

    -- Count generations in current calendar day
    SELECT COUNT(*) INTO v_usage_count
    FROM public.recipe_generations
    WHERE user_id = p_user_id
      AND created_at >= v_period_start;
  END IF;

  -- Check if quota allows this request (for non-unlimited tiers)
  IF normalized_tier != 'unlimited' THEN
    IF (v_usage_count + p_cost) > v_limit THEN
      v_exhausted := TRUE;
      v_ok := FALSE;
    ELSE
      v_ok := TRUE;
      -- Consume quota by logging generation
      INSERT INTO public.recipe_generations (user_id, feature)
      VALUES (p_user_id, p_feature);
    END IF;
  END IF;

  -- Calculate remaining count
  DECLARE
    v_recipes_remaining INT;
  BEGIN
    IF normalized_tier = 'unlimited' THEN
      v_recipes_remaining := NULL; -- unlimited
    ELSE
      v_recipes_remaining := GREATEST(0, v_limit - v_usage_count);
    END IF;

    -- Backward compatibility: if not requesting extended return, just return ok boolean as JSON
    IF NOT p_return_extended THEN
      RETURN jsonb_build_object('ok', v_ok);
    END IF;

    -- Extended return with full usage info
    RETURN jsonb_build_object(
      'ok', v_ok,
      'feature', p_feature,
      'recipes_remaining', v_recipes_remaining,
      'images_remaining', NULL, -- unified, so images_remaining is not relevant
      'exhausted', v_exhausted,
      'period_end', CASE
        WHEN normalized_tier = 'free' THEN NULL -- rolling window
        ELSE v_entitlement.current_period_end
      END,
      'tier', normalized_tier
    );
  END;
END;
$$;

-- Update get_usage_status RPC for unified recipe package model
CREATE OR REPLACE FUNCTION public.get_usage_status(p_user_id UUID)
RETURNS TABLE (
  tier TEXT,
  recipes_limit INT,
  recipes_used INT,
  recipes_unlimited BOOLEAN,
  images_limit INT, -- kept for compatibility but always NULL
  images_used INT, -- kept for compatibility but always NULL
  images_unlimited BOOLEAN, -- kept for compatibility but always TRUE
  period_end TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_entitlement RECORD;
  v_usage_count INT := 0;
  v_period_start TIMESTAMPTZ;
BEGIN
  -- Get user entitlement
  SELECT * INTO v_entitlement
  FROM public.user_entitlements
  WHERE user_id = p_user_id;

  -- Return default free tier if no entitlement
  IF v_entitlement IS NULL THEN
    RETURN QUERY SELECT
      'free'::TEXT,
      7::INT, -- 7 per ISO week
      0::INT,
      false::BOOLEAN,
      NULL::INT, -- images not tracked separately
      NULL::INT,
      true::BOOLEAN, -- images unlimited (limited by recipes)
      date_trunc('week', NOW()) + INTERVAL '7 days'::TIMESTAMPTZ; -- ISO week boundary
    RETURN;
  END IF;

  -- Normalize tier names
  DECLARE
    normalized_tier TEXT := v_entitlement.tier;
  BEGIN
    IF v_entitlement.tier = 'pro' THEN
      normalized_tier := 'premium';
    END IF;
  END;

  -- Count usage based on tier
  IF normalized_tier = 'unlimited' THEN
    -- Unlimited: no counting needed
    v_usage_count := 0;
  ELSIF normalized_tier = 'premium' THEN
    -- Premium: count in billing period
    v_period_start := v_entitlement.current_period_start;
    SELECT COUNT(*) INTO v_usage_count
    FROM public.recipe_generations
    WHERE user_id = p_user_id
      AND created_at >= v_period_start
      AND created_at < v_entitlement.current_period_end;
  ELSE
    -- Free: count in ISO week (Monday 00:00 UTC reset)
    v_period_start := date_trunc('week', NOW());
    SELECT COUNT(*) INTO v_usage_count
    FROM public.recipe_generations
    WHERE user_id = p_user_id
      AND created_at >= v_period_start;
  END IF;

  -- Return usage status
  RETURN QUERY SELECT
    normalized_tier,
    CASE
      WHEN normalized_tier = 'unlimited' THEN NULL
      WHEN normalized_tier = 'premium' THEN 75
      ELSE 3 -- free
    END,
    CASE
      WHEN normalized_tier = 'unlimited' THEN NULL
      ELSE v_usage_count
    END,
    (normalized_tier = 'unlimited')::BOOLEAN,
    NULL::INT, -- images_limit (unified)
    NULL::INT, -- images_used (unified)
    true::BOOLEAN, -- images_unlimited (always true now)
    CASE
      WHEN normalized_tier = 'free' THEN date_trunc('week', NOW()) + INTERVAL '7 days' -- ISO week boundary
      ELSE v_entitlement.current_period_end
    END;
END;
$$;

-- Update existing user entitlements to use new tier names
UPDATE public.user_entitlements
SET tier = 'premium'
WHERE tier = 'pro';

UPDATE public.user_entitlements
SET tier = 'free'
WHERE tier NOT IN ('premium', 'unlimited');