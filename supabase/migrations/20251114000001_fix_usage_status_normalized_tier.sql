-- Fix get_usage_status RPC normalized_tier variable scope issue
-- The normalized_tier variable was declared inside a nested block but used outside,
-- causing "column normalized_tier does not exist" errors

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
      3::INT, -- 3 per calendar day
      0::INT,
      false::BOOLEAN,
      NULL::INT, -- images not tracked separately
      NULL::INT,
      true::BOOLEAN, -- images unlimited (limited by recipes)
      date_trunc('day', NOW()) + INTERVAL '1 day'::TIMESTAMPTZ; -- calendar day boundary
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
    -- Free: count in calendar day
    v_period_start := date_trunc('day', NOW());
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
      WHEN normalized_tier = 'free' THEN date_trunc('day', NOW()) + INTERVAL '1 day' -- calendar day boundary
      ELSE v_entitlement.current_period_end
    END;
END;
$$;

