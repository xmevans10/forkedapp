-- Consolidate free-tier quota policy to 7 recipes per ISO week
-- This migration ensures all quota logic, defaults, and functions align with the single policy:
-- Free tier: 7 recipes per ISO week (resets Monday 00:00 UTC)
-- Pro tier: unlimited
--
-- This migration is idempotent and can be safely re-run.

-- 1. Set default quota to 7 (idempotent - only changes if different)
ALTER TABLE public.user_entitlements ALTER COLUMN recipes_quota SET DEFAULT 7;

-- 2. Update existing free-tier rows to 7 (idempotent - only updates rows that need changing)
UPDATE public.user_entitlements 
SET recipes_quota = 7 
WHERE tier = 'free' AND recipes_quota != 7;

-- 3. Update column comment to reflect ISO week policy
COMMENT ON COLUMN public.user_entitlements.recipes_quota IS 'Number of recipes allowed per period. Free tier: 7 per ISO week (Monday 00:00 UTC reset). Pro tier: unlimited.';

-- 4. Fix get_usage_status function to use 7 per ISO week instead of 3 per calendar day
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
SET search_path = 'public'
AS $$
DECLARE
  v_entitlement RECORD;
  v_usage_count INT := 0;
  v_period_start TIMESTAMPTZ;
  normalized_tier TEXT; -- Declare at function level for proper scoping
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
      date_trunc('week', NOW()) + INTERVAL '7 days'::TIMESTAMPTZ; -- ISO week boundary (Monday 00:00 UTC)
    RETURN;
  END IF;

  -- Normalize tier names (moved out of nested block to fix scoping)
  normalized_tier := v_entitlement.tier;
  IF v_entitlement.tier = 'pro' THEN
    normalized_tier := 'premium';
  END IF;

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
      ELSE 7 -- free: 7 per ISO week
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
      WHEN normalized_tier = 'free' THEN date_trunc('week', NOW()) + INTERVAL '7 days' -- ISO week boundary (Monday 00:00 UTC)
      ELSE v_entitlement.current_period_end
    END;
END;
$$;

-- 5. Fix get_usage_status_detailed function to use ISO week for free tier instead of month
CREATE OR REPLACE FUNCTION public.get_usage_status_detailed(p_user_id UUID)
RETURNS TABLE (
  tier TEXT,
  period_start TIMESTAMPTZ,
  period_end TIMESTAMPTZ,
  recipes_used INT,
  images_used INT,
  recipes_limit INT,
  images_limit INT,
  next_reset_time TIMESTAMPTZ,
  overage_cost_estimate DECIMAL(10, 2),
  billing_status TEXT,
  is_over_quota BOOLEAN
) AS $$
DECLARE
  v_entitlement RECORD;
  v_usage RECORD;
  v_overage_cost DECIMAL(10, 2) := 0;
  v_is_over_quota BOOLEAN := false;
  v_period_start TIMESTAMPTZ;
  v_period_end TIMESTAMPTZ;
BEGIN
  -- Get user entitlement
  SELECT * INTO v_entitlement
  FROM public.user_entitlements
  WHERE user_id = p_user_id;

  -- Return default free tier if no entitlement
  IF v_entitlement IS NULL THEN
    v_period_start := date_trunc('week', NOW()); -- ISO week start (Monday 00:00 UTC)
    v_period_end := date_trunc('week', NOW()) + INTERVAL '7 days'; -- ISO week end
    RETURN QUERY SELECT
      'free'::TEXT,
      v_period_start::TIMESTAMPTZ,
      v_period_end::TIMESTAMPTZ,
      0::INT,
      0::INT,
      7::INT, -- 7 per ISO week
      3::INT,
      v_period_end::TIMESTAMPTZ, -- next reset time (Monday 00:00 UTC)
      0::DECIMAL,
      NULL::TEXT,
      false::BOOLEAN;
    RETURN;
  END IF;

  -- Get current usage (get_user_current_usage already handles ISO week for free tier)
  -- Use the period values returned by get_user_current_usage to avoid redundancy
  SELECT * INTO v_usage
  FROM get_user_current_usage(p_user_id);

  -- Use period values from get_user_current_usage (already calculated correctly for free/pro tiers)
  v_period_start := v_usage.period_start;
  v_period_end := v_usage.period_end;

  -- Determine if over quota (for any reason)
  IF v_usage.recipes_used >= v_entitlement.recipes_quota OR
     v_entitlement.billing_status = 'delinquent' THEN
    v_is_over_quota := true;
  END IF;

  -- Calculate overage cost estimate (rough estimate based on usage patterns)
  -- For recipes: ~$0.01 per recipe based on Gemini token costs
  -- For images: ~$0.05 per image based on Flux costs
  IF v_is_over_quota THEN
    v_overage_cost := (v_usage.recipes_used - v_entitlement.recipes_quota) * 0.01 +
                      GREATEST(0, v_usage.images_used - v_entitlement.images_quota) * 0.05;
    v_overage_cost := GREATEST(0, v_overage_cost); -- Ensure non-negative
  END IF;

  RETURN QUERY SELECT
    v_entitlement.tier,
    v_period_start,
    v_period_end,
    v_usage.recipes_used,
    v_usage.images_used,
    v_entitlement.recipes_quota,
    v_entitlement.images_quota,
    v_period_end, -- next reset time (ISO week boundary for free, billing period end for pro)
    v_overage_cost,
    v_entitlement.billing_status,
    v_is_over_quota;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public';



