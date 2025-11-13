-- Add Unlimited tier and extend usage RPCs for entitlement validation
-- Unlimited tier: $29.99/month with unlimited recipes and images

-- Add unlimited tier to tier configuration
INSERT INTO public.tier_config (tier, recipes_quota, images_quota, unlimited_images, display_name, price_monthly_usd)
VALUES ('unlimited', 999999, 999999, true, 'Unlimited', 2999)
ON CONFLICT (tier) DO UPDATE SET
  recipes_quota = EXCLUDED.recipes_quota,
  images_quota = EXCLUDED.images_quota,
  unlimited_images = EXCLUDED.unlimited_images,
  display_name = EXCLUDED.display_name,
  price_monthly_usd = EXCLUDED.price_monthly_usd;

-- Extend check_and_consume_usage RPC to return structured usage data
-- Preserve backward compatibility by keeping BOOLEAN return for existing callers
-- Add optional parameter to request extended return shape
CREATE OR REPLACE FUNCTION public.check_and_consume_usage(
  p_user_id UUID,
  p_feature TEXT,
  p_cost INT DEFAULT 1,
  p_return_extended BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_entitlement RECORD;
  v_usage RECORD;
  v_limit INT;
  v_used INT;
  v_feature_type TEXT;
  v_ok BOOLEAN := FALSE;
  v_exhausted BOOLEAN := FALSE;
BEGIN
  -- Validate inputs
  IF p_user_id IS NULL OR p_feature IS NULL OR p_cost < 1 THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'invalid_input',
      'feature', p_feature,
      'recipes_remaining', null,
      'images_remaining', null,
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
      current_period_start,
      current_period_end
    )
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

  -- Determine feature type and limits
  IF p_feature IN ('text_generate', 'text_generate_pro') THEN
    v_feature_type := 'recipes';
    -- Unlimited tier gets unlimited recipes
    IF v_entitlement.tier = 'unlimited' THEN
      v_limit := 999999;
    ELSE
      v_limit := v_entitlement.recipes_quota;
    END IF;
  ELSIF p_feature = 'image_generate' THEN
    v_feature_type := 'images';
    -- Unlimited tier gets unlimited images
    IF v_entitlement.tier = 'unlimited' THEN
      v_limit := 999999;
    ELSIF v_entitlement.unlimited_images THEN
      v_limit := 999999;
    ELSE
      v_limit := v_entitlement.images_quota;
    END IF;
  ELSE
    -- Unknown feature
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'unknown_feature',
      'feature', p_feature,
      'recipes_remaining', null,
      'images_remaining', null,
      'exhausted', false,
      'period_end', v_entitlement.current_period_end
    );
  END IF;

  -- Get current usage for the feature type
  SELECT * INTO v_usage
  FROM get_user_current_usage(p_user_id);

  -- Determine used count based on feature
  IF v_feature_type = 'recipes' THEN
    v_used := v_usage.recipes_used;
  ELSE
    v_used := v_usage.images_used;
  END IF;

  -- Check if quota allows this request
  IF (v_used + p_cost) > v_limit THEN
    v_exhausted := TRUE;
    v_ok := FALSE;
  ELSE
    v_ok := TRUE;
    -- Consume quota by logging usage
    INSERT INTO usage_logs (user_id, event_type, metadata)
    VALUES (
      p_user_id,
      CASE
        WHEN v_feature_type = 'recipes' THEN 'recipe_generated'
        ELSE 'image_generated'
      END,
      jsonb_build_object('cost', p_cost, 'feature', p_feature, 'tier', v_entitlement.tier)
    );
  END IF;

  -- Calculate remaining counts
  DECLARE
    v_recipes_remaining INT;
    v_images_remaining INT;
  BEGIN
    IF v_entitlement.tier = 'unlimited' THEN
      v_recipes_remaining := NULL;
      v_images_remaining := NULL;
    ELSE
      v_recipes_remaining := GREATEST(0, v_entitlement.recipes_quota - v_usage.recipes_used);
      v_images_remaining := GREATEST(0, v_entitlement.images_quota - v_usage.images_used);
      IF v_entitlement.unlimited_images THEN
        v_images_remaining := NULL;
      END IF;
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
      'images_remaining', v_images_remaining,
      'exhausted', v_exhausted,
      'period_end', v_entitlement.current_period_end
    );
  END;
END;
$$;

-- Create get_usage_status RPC for UI usage display
CREATE OR REPLACE FUNCTION get_usage_status(p_user_id UUID)
RETURNS TABLE (
  tier TEXT,
  recipes_limit INT,
  recipes_used INT,
  recipes_unlimited BOOLEAN,
  images_limit INT,
  images_used INT,
  images_unlimited BOOLEAN,
  period_end TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_entitlement RECORD;
  v_usage RECORD;
BEGIN
  -- Get user entitlement
  SELECT * INTO v_entitlement
  FROM public.user_entitlements
  WHERE user_id = p_user_id;

  -- Return empty row if no entitlement
  IF v_entitlement IS NULL THEN
    RETURN QUERY SELECT
      'free'::TEXT,
      10::INT,
      0::INT,
      false::BOOLEAN,
      3::INT,
      0::INT,
      false::BOOLEAN,
      (date_trunc('month', NOW()) + INTERVAL '1 month')::TIMESTAMPTZ;
    RETURN;
  END IF;

  -- Get current usage
  SELECT * INTO v_usage
  FROM get_user_current_usage(p_user_id);

  -- Return usage status
  RETURN QUERY SELECT
    v_entitlement.tier,
    CASE
      WHEN v_entitlement.tier = 'unlimited' THEN NULL
      ELSE v_entitlement.recipes_quota
    END,
    CASE
      WHEN v_entitlement.tier = 'unlimited' THEN NULL
      ELSE v_usage.recipes_used
    END,
    (v_entitlement.tier = 'unlimited')::BOOLEAN,
    CASE
      WHEN v_entitlement.tier = 'unlimited' OR v_entitlement.unlimited_images THEN NULL
      ELSE v_entitlement.images_quota
    END,
    CASE
      WHEN v_entitlement.tier = 'unlimited' OR v_entitlement.unlimited_images THEN NULL
      ELSE v_usage.images_used
    END,
    (v_entitlement.tier = 'unlimited' OR v_entitlement.unlimited_images)::BOOLEAN,
    v_entitlement.current_period_end;
END;
$$;

-- Update tier configuration function to include unlimited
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
      WHEN p_tier = 'unlimited' THEN NULL
      ELSE 10
    END AS recipes_quota,
    CASE
      WHEN p_tier = 'free' THEN 3
      WHEN p_tier = 'plus' THEN 30
      WHEN p_tier = 'pro' THEN NULL
      WHEN p_tier = 'unlimited' THEN NULL
      ELSE 3
    END AS images_quota,
    CASE
      WHEN p_tier = 'pro' OR p_tier = 'unlimited' THEN true
      ELSE false
    END AS unlimited_images,
    CASE
      WHEN p_tier = 'free' THEN 'Free'
      WHEN p_tier = 'plus' THEN 'Plus'
      WHEN p_tier = 'pro' THEN 'Pro'
      WHEN p_tier = 'unlimited' THEN 'Unlimited'
      ELSE 'Free'
    END AS display_name,
    CASE
      WHEN p_tier = 'free' THEN 0
      WHEN p_tier = 'plus' THEN 799
      WHEN p_tier = 'pro' THEN 1499
      WHEN p_tier = 'unlimited' THEN 2999
      ELSE 0
    END AS price_monthly_usd;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

