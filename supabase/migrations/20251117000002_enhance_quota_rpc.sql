-- Enhance can_user_generate_recipe RPC with billing resilience features
-- Adds ban check, hard caps, billing status validation, and is_over_quota field

CREATE OR REPLACE FUNCTION public.can_user_generate_recipe(p_user_id UUID)
RETURNS TABLE (
  allowed BOOLEAN,
  reason TEXT,
  recipes_used INT,
  recipes_quota INT,
  images_used INT,
  images_quota INT,
  billing_status TEXT,
  is_over_quota BOOLEAN
) AS $$
DECLARE
  v_entitlement RECORD;
  v_usage RECORD;
  v_user_status TEXT;
  v_hard_cap_recipes INT := 1000; -- Hard cap even for unlimited tier
BEGIN
  -- Check if user is banned (removed status)
  SELECT raw_user_meta_data->>'status' INTO v_user_status
  FROM auth.users
  WHERE id = p_user_id;

  IF v_user_status = 'removed' THEN
    RETURN QUERY SELECT
      false AS allowed,
      'user_banned' AS reason,
      0 AS recipes_used,
      0 AS recipes_quota,
      0 AS images_used,
      0 AS images_quota,
      NULL::TEXT AS billing_status,
      true AS is_over_quota;
    RETURN;
  END IF;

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

  -- Check billing status - block delinquent users
  IF v_entitlement.billing_status = 'delinquent' THEN
    RETURN QUERY SELECT
      false AS allowed,
      'billing_delinquent' AS reason,
      0 AS recipes_used,
      0 AS recipes_quota,
      0 AS images_used,
      0 AS images_quota,
      v_entitlement.billing_status,
      true AS is_over_quota;
    RETURN;
  END IF;

  -- Get current usage
  SELECT * INTO v_usage
  FROM get_user_current_usage(p_user_id);

  -- Check hard cap (even for unlimited tier)
  IF v_usage.recipes_used >= v_hard_cap_recipes THEN
    RETURN QUERY SELECT
      false AS allowed,
      'hard_cap_exceeded' AS reason,
      v_usage.recipes_used,
      v_hard_cap_recipes,
      v_usage.images_used,
      v_entitlement.images_quota,
      v_entitlement.billing_status,
      true AS is_over_quota;
    RETURN;
  END IF;

  -- Check if tier quota exceeded
  IF v_usage.recipes_used >= v_entitlement.recipes_quota THEN
    RETURN QUERY SELECT
      false AS allowed,
      'recipe_quota_exceeded' AS reason,
      v_usage.recipes_used,
      v_entitlement.recipes_quota,
      v_usage.images_used,
      v_entitlement.images_quota,
      v_entitlement.billing_status,
      true AS is_over_quota;
    RETURN;
  END IF;

  -- User is allowed to generate
  RETURN QUERY SELECT
    true AS allowed,
    NULL AS reason,
    v_usage.recipes_used,
    v_entitlement.recipes_quota,
    v_usage.images_used,
    v_entitlement.images_quota,
    v_entitlement.billing_status,
    false AS is_over_quota;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create new get_usage_status_detailed RPC for comprehensive usage data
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
BEGIN
  -- Get user entitlement
  SELECT * INTO v_entitlement
  FROM public.user_entitlements
  WHERE user_id = p_user_id;

  -- Return default free tier if no entitlement
  IF v_entitlement IS NULL THEN
    RETURN QUERY SELECT
      'free'::TEXT,
      date_trunc('month', NOW())::TIMESTAMPTZ,
      (date_trunc('month', NOW()) + INTERVAL '1 month')::TIMESTAMPTZ,
      0::INT,
      0::INT,
      10::INT, -- 3 per rolling 24h, but show 10 for UI
      3::INT,
      (date_trunc('month', NOW()) + INTERVAL '1 month')::TIMESTAMPTZ,
      0::DECIMAL,
      NULL::TEXT,
      false::BOOLEAN;
    RETURN;
  END IF;

  -- Get current usage
  SELECT * INTO v_usage
  FROM get_user_current_usage(p_user_id);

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
    v_entitlement.current_period_start,
    v_entitlement.current_period_end,
    v_usage.recipes_used,
    v_usage.images_used,
    v_entitlement.recipes_quota,
    v_entitlement.images_quota,
    v_entitlement.current_period_end,
    v_overage_cost,
    v_entitlement.billing_status,
    v_is_over_quota;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
