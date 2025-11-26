-- Create unified pre-check RPC for generation context
-- Consolidates entitlement, usage, rate limit, and quota checks into a single call

CREATE OR REPLACE FUNCTION get_user_generation_context(
  p_user_id UUID,
  p_feature TEXT DEFAULT 'recipe_package',
  p_cost INT DEFAULT 1
)
RETURNS TABLE (
  allowed BOOLEAN,
  reason TEXT,
  tier TEXT,
  billing_status TEXT,
  recipes_used INT,
  recipes_quota INT,
  recipes_remaining INT,
  images_used INT,
  images_quota INT,
  images_remaining INT,
  is_over_quota BOOLEAN,
  period_end TIMESTAMPTZ,
  rate_limited BOOLEAN
) AS $$
DECLARE
  v_entitlement RECORD;
  v_usage RECORD;
  v_normalized_tier TEXT;
  v_is_unlimited BOOLEAN;
  v_rate_limit_count INT;
  v_rate_limit_window INT;
BEGIN
  -- 1. Get user entitlement (with billing status)
  SELECT 
    ue.tier,
    ue.billing_status,
    ue.recipes_quota,
    ue.images_quota,
    ue.unlimited_images,
    ue.current_period_start,
    ue.current_period_end
  INTO v_entitlement
  FROM user_entitlements ue
  WHERE ue.user_id = p_user_id;

  -- If no entitlement exists, create default free tier
  IF NOT FOUND THEN
    INSERT INTO user_entitlements (
      user_id,
      tier,
      billing_status,
      recipes_quota,
      images_quota,
      unlimited_images,
      current_period_start,
      current_period_end
    ) VALUES (
      p_user_id,
      'free',
      'active',
      3, -- Free tier gets 3 recipes per calendar day
      0, -- Free tier gets 0 images
      false,
      NOW(),
      NOW() + INTERVAL '30 days'
    )
    RETURNING *
    INTO v_entitlement;
  END IF;

  -- Normalize tier
  v_normalized_tier := CASE
    WHEN v_entitlement.tier IN ('pro', 'unlimited', 'unlimited_monthly') THEN 'pro'
    ELSE 'free'
  END;

  v_is_unlimited := v_normalized_tier = 'pro';

  -- 2. Get current usage
  -- Note: recipe_generations table stores all generations (unified quota model)
  -- Free users: Calendar day (resets at midnight)
  -- Pro users: Current billing period
  -- 
  -- Scoping note: v_usage is declared in outer scope (line 26) but assigned in this inner block.
  -- This allows us to calculate v_period_start locally while updating the outer v_usage variable.
  DECLARE
    v_period_start TIMESTAMPTZ;
  BEGIN
    -- Calculate period start based on tier
    IF v_normalized_tier = 'free' THEN
      v_period_start := date_trunc('day', NOW()); -- Calendar day for free users
    ELSE
      v_period_start := v_entitlement.current_period_start; -- Billing period for pro users
    END IF;

    SELECT 
      COALESCE(COUNT(*), 0)::INT as recipes_used,
      0::INT as images_used -- Images are unified with recipes in the new quota model
    INTO v_usage
    FROM recipe_generations
    WHERE user_id = p_user_id
      AND created_at >= v_period_start;

    -- Default to 0 if no usage found
    IF v_usage IS NULL THEN
      v_usage.recipes_used := 0;
      v_usage.images_used := 0;
    END IF;
  END;

  -- 3. Check rate limit (read-only, increment happens separately in check_rate_limit_secure)
  -- Note: Rate limit increment should happen in the edge function before calling this RPC
  v_rate_limit_window := FLOOR(EXTRACT(EPOCH FROM NOW()) / 60)::INT;
  
  SELECT COALESCE(count, 0)
  INTO v_rate_limit_count
  FROM rate_limits
  WHERE scope = 'user:' || p_user_id || ':' || v_rate_limit_window;

  -- 4. Calculate remaining quotas
  DECLARE
    v_recipes_remaining INT;
    v_images_remaining INT;
    v_allowed BOOLEAN := true;
    v_reason TEXT := 'allowed';
    v_is_over_quota BOOLEAN := false;
  BEGIN
    -- Check billing status
    IF v_entitlement.billing_status = 'delinquent' THEN
      v_allowed := false;
      v_reason := 'billing_delinquent';
      v_is_over_quota := true;
    -- Check if user is banned
    ELSIF v_entitlement.billing_status = 'banned' THEN
      v_allowed := false;
      v_reason := 'user_banned';
      v_is_over_quota := true;
    -- Check rate limit
    ELSIF v_rate_limit_count >= 10 THEN
      v_allowed := false;
      v_reason := 'rate_limited';
      v_is_over_quota := false; -- Rate limit is not a quota issue
    -- Check quota for non-unlimited users
    ELSIF NOT v_is_unlimited THEN
      -- Calculate remaining
      v_recipes_remaining := GREATEST(0, v_entitlement.recipes_quota - v_usage.recipes_used);
      v_images_remaining := GREATEST(0, v_entitlement.images_quota - v_usage.images_used);

      -- Check if quota exceeded
      -- Accept both 'recipe_package' and 'text_generate' for backward compatibility
      IF (p_feature = 'recipe_package' OR p_feature = 'text_generate') AND v_recipes_remaining < p_cost THEN
        v_allowed := false;
        v_reason := 'quota_exceeded';
        v_is_over_quota := true;
      ELSIF p_feature = 'image_generate' AND v_images_remaining < p_cost THEN
        v_allowed := false;
        v_reason := 'quota_exceeded';
        v_is_over_quota := true;
      END IF;
    ELSE
      -- Unlimited tier
      v_recipes_remaining := 999999;
      v_images_remaining := 999999;
    END IF;

    -- Return consolidated context
    RETURN QUERY SELECT
      v_allowed,
      v_reason,
      v_normalized_tier,
      v_entitlement.billing_status,
      v_usage.recipes_used,
      v_entitlement.recipes_quota,
      COALESCE(v_recipes_remaining, 999999),
      v_usage.images_used,
      v_entitlement.images_quota,
      COALESCE(v_images_remaining, 999999),
      v_is_over_quota,
      v_entitlement.current_period_end,
      v_rate_limit_count >= 10;
  END;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION get_user_generation_context IS 'Unified pre-check for AI generation: returns entitlement, usage, quota, and rate limit status in a single call';
