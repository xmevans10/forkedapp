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

