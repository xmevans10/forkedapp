-- Database functions for billing quota checks and usage aggregation

-- Get user's current usage for billing period
CREATE OR REPLACE FUNCTION get_user_current_usage(p_user_id UUID)
RETURNS TABLE (
  recipes_used INT,
  images_used INT,
  period_start TIMESTAMPTZ,
  period_end TIMESTAMPTZ
) AS $$
DECLARE
  v_period_start TIMESTAMPTZ;
  v_period_end TIMESTAMPTZ;
BEGIN
  -- Get user's billing period from entitlements
  SELECT current_period_start, current_period_end
  INTO v_period_start, v_period_end
  FROM user_entitlements
  WHERE user_id = p_user_id;

  -- If no entitlement record, use current month
  IF v_period_start IS NULL THEN
    v_period_start := date_trunc('month', NOW());
    v_period_end := date_trunc('month', NOW()) + INTERVAL '1 month';
  END IF;

  RETURN QUERY
  SELECT
    COALESCE(SUM(CASE WHEN event_type = 'recipe_generated' THEN 1 ELSE 0 END)::INT, 0) AS recipes_used,
    COALESCE(SUM(CASE WHEN event_type = 'image_generated' THEN 1 ELSE 0 END)::INT, 0) AS images_used,
    v_period_start AS period_start,
    v_period_end AS period_end
  FROM usage_logs
  WHERE user_id = p_user_id
    AND created_at >= v_period_start
    AND created_at < v_period_end;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Check if user can generate recipe (quota check)
CREATE OR REPLACE FUNCTION can_user_generate_recipe(p_user_id UUID)
RETURNS TABLE (
  allowed BOOLEAN,
  reason TEXT,
  recipes_used INT,
  recipes_quota INT,
  images_used INT,
  images_quota INT
) AS $$
DECLARE
  v_entitlement RECORD;
  v_usage RECORD;
BEGIN
  -- Get entitlements
  SELECT * INTO v_entitlement
  FROM user_entitlements
  WHERE user_id = p_user_id;

  -- If no entitlement, create default free tier
  IF NOT FOUND THEN
    INSERT INTO user_entitlements (user_id, tier, recipes_quota, images_quota, current_period_start, current_period_end)
    VALUES (
      p_user_id, 
      'free', 
      10, 
      3,
      date_trunc('month', NOW()),
      date_trunc('month', NOW()) + INTERVAL '1 month'
    )
    RETURNING * INTO v_entitlement;
  END IF;

  -- Get current usage
  SELECT * INTO v_usage
  FROM get_user_current_usage(p_user_id);

  -- Check if quota exceeded
  IF v_usage.recipes_used >= v_entitlement.recipes_quota THEN
    RETURN QUERY SELECT
      false AS allowed,
      'recipe_quota_exceeded' AS reason,
      v_usage.recipes_used,
      v_entitlement.recipes_quota,
      v_usage.images_used,
      v_entitlement.images_quota;
  ELSE
    RETURN QUERY SELECT
      true AS allowed,
      NULL AS reason,
      v_usage.recipes_used,
      v_entitlement.recipes_quota,
      v_usage.images_used,
      v_entitlement.images_quota;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Check if user can generate image (separate quota check)
CREATE OR REPLACE FUNCTION can_user_generate_image(p_user_id UUID)
RETURNS TABLE (
  allowed BOOLEAN,
  reason TEXT,
  images_used INT,
  images_quota INT
) AS $$
DECLARE
  v_entitlement RECORD;
  v_usage RECORD;
BEGIN
  -- Get entitlements
  SELECT * INTO v_entitlement
  FROM user_entitlements
  WHERE user_id = p_user_id;

  -- If no entitlement, create default free tier
  IF NOT FOUND THEN
    INSERT INTO user_entitlements (user_id, tier, recipes_quota, images_quota, current_period_start, current_period_end)
    VALUES (
      p_user_id, 
      'free', 
      10, 
      3,
      date_trunc('month', NOW()),
      date_trunc('month', NOW()) + INTERVAL '1 month'
    )
    RETURNING * INTO v_entitlement;
  END IF;

  -- If unlimited images, always allow
  IF v_entitlement.unlimited_images THEN
    RETURN QUERY SELECT
      true AS allowed,
      NULL AS reason,
      0 AS images_used,
      999999 AS images_quota;
    RETURN;
  END IF;

  -- Get current usage
  SELECT * INTO v_usage
  FROM get_user_current_usage(p_user_id);

  -- Check if quota exceeded
  IF v_usage.images_used >= v_entitlement.images_quota THEN
    RETURN QUERY SELECT
      false AS allowed,
      'image_quota_exceeded' AS reason,
      v_usage.images_used,
      v_entitlement.images_quota;
  ELSE
    RETURN QUERY SELECT
      true AS allowed,
      NULL AS reason,
      v_usage.images_used,
      v_entitlement.images_quota;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get tier configuration (for UI display)
CREATE OR REPLACE FUNCTION get_tier_config(p_tier TEXT)
RETURNS TABLE (
  tier TEXT,
  recipes_quota INT,
  images_quota INT,
  unlimited_images BOOLEAN,
  display_name TEXT,
  price_monthly_usd INT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p_tier,
    CASE 
      WHEN p_tier = 'free' THEN 10
      WHEN p_tier = 'plus' THEN 100
      WHEN p_tier = 'pro' THEN 100
      ELSE 10
    END AS recipes_quota,
    CASE 
      WHEN p_tier = 'free' THEN 3
      WHEN p_tier = 'plus' THEN 30
      WHEN p_tier = 'pro' THEN 999999
      ELSE 3
    END AS images_quota,
    CASE 
      WHEN p_tier = 'pro' THEN true
      ELSE false
    END AS unlimited_images,
    CASE 
      WHEN p_tier = 'free' THEN 'Free'
      WHEN p_tier = 'plus' THEN 'Plus'
      WHEN p_tier = 'pro' THEN 'Pro'
      ELSE 'Free'
    END AS display_name,
    CASE 
      WHEN p_tier = 'free' THEN 0
      WHEN p_tier = 'plus' THEN 799
      WHEN p_tier = 'pro' THEN 1499
      ELSE 0
    END AS price_monthly_usd;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Transactional quota check and consumption (NEW - for Edge Function calls)
-- This is the authoritative quota check used by Edge Functions
-- Returns TRUE if quota is available and consumed, FALSE if quota exceeded
CREATE OR REPLACE FUNCTION public.check_and_consume_usage(
  p_user_id UUID,
  p_feature TEXT,
  p_cost INT DEFAULT 1
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_limit INT;
  v_entitlement RECORD;
  v_today_used INT;
BEGIN
  -- Validate inputs
  IF p_user_id IS NULL OR p_feature IS NULL OR p_cost < 1 THEN
    RETURN FALSE;
  END IF;

  -- Get feature limit
  SELECT daily_limit INTO v_limit
  FROM public.features
  WHERE id = p_feature;

  IF v_limit IS NULL THEN
    -- Feature not found, deny
    RETURN FALSE;
  END IF;

  -- Check entitlements and tier limits (can upgrade daily_limit for paid users)
  SELECT * INTO v_entitlement
  FROM public.user_entitlements
  WHERE user_id = p_user_id;

  -- If no entitlement record, create free tier default
  IF v_entitlement IS NULL THEN
    INSERT INTO public.user_entitlements (user_id, tier, recipes_quota, images_quota, current_period_start, current_period_end)
    VALUES (
      p_user_id,
      'free',
      10,
      3,
      date_trunc('month', NOW()),
      date_trunc('month', NOW()) + INTERVAL '1 month'
    )
    RETURNING * INTO v_entitlement;
  END IF;

  -- Apply tier-specific limits for certain features
  IF p_feature = 'text_generate' THEN
    -- Use recipes_quota for text generation
    IF v_entitlement.tier = 'pro' THEN
      v_limit := 100;
    ELSIF v_entitlement.tier = 'plus' THEN
      v_limit := 100;
    ELSE
      v_limit := 10; -- free
    END IF;
  ELSIF p_feature = 'image_generate' THEN
    -- Use images_quota for image generation
    IF v_entitlement.unlimited_images THEN
      RETURN TRUE; -- Unlimited images for pro
    ELSIF v_entitlement.tier = 'pro' THEN
      v_limit := 999999;
    ELSIF v_entitlement.tier = 'plus' THEN
      v_limit := 30;
    ELSE
      v_limit := 3; -- free
    END IF;
  END IF;

  -- Get today's usage count
  SELECT COALESCE(used, 0) INTO v_today_used
  FROM public.usage_counters
  WHERE user_id = p_user_id
    AND feature_id = p_feature
    AND day = CURRENT_DATE;

  -- Check if quota allows this request
  IF (v_today_used + p_cost) > v_limit THEN
    RETURN FALSE;
  END IF;

  -- Upsert today's counter and increment
  INSERT INTO public.usage_counters (user_id, feature_id, day, used)
  VALUES (p_user_id, p_feature, CURRENT_DATE, p_cost)
  ON CONFLICT (user_id, feature_id, day)
  DO UPDATE SET used = used + p_cost;

  RETURN TRUE;
END;
$$;

