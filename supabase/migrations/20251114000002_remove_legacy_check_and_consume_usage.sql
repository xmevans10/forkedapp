-- Remove legacy check_and_consume_usage function overload to fix PostgREST PGRST203 error
-- PostgREST cannot disambiguate between boolean-returning and JSONB-returning overloads
--
-- Also fixes normalized_tier variable scope issue by declaring it at function level
-- instead of in a nested block (prevents "column normalized_tier does not exist" errors)

-- Drop the legacy boolean-returning version (from 021_create_billing_functions.sql)
DROP FUNCTION IF EXISTS public.check_and_consume_usage(UUID, TEXT, INT);

-- Recreate the JSONB-returning version with the latest logic from 20251113000001_recipe_package_quota.sql
-- This ensures edge functions can call the RPC without ambiguity
-- Includes scoping fix to prevent runtime errors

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
  normalized_tier TEXT; -- Declare at function level for proper scoping (FIXED)
  v_recipes_remaining INT;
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
      3, -- 3 per rolling 24h
      3, -- unused but set for compatibility
      true, -- unlimited images (but limited by recipe quota)
      NOW(), -- rolling window, not used for free
      NOW() + INTERVAL '24 hours' -- placeholder
    )
    RETURNING * INTO v_entitlement;
  END IF;

  -- Normalize tier names (pro -> premium for backward compatibility)
  -- NOTE: moved out of nested block to fix scoping issue
  normalized_tier := v_entitlement.tier;
  IF v_entitlement.tier = 'pro' THEN
    normalized_tier := 'premium';
  END IF;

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
    -- Free: 3 per rolling 24 hours
    v_limit := 3;
    v_period_start := NOW() - INTERVAL '24 hours';

    -- Count generations in last 24 hours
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
$$;
