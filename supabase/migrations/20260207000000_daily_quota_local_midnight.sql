-- Daily free-tier quota: 5 generations per local day (midnight reset)
-- Uses client-provided timezone offset minutes to calculate local day boundaries.

-- 1) Update default and existing free-tier quotas
ALTER TABLE public.user_entitlements ALTER COLUMN recipes_quota SET DEFAULT 5;

UPDATE public.user_entitlements
SET recipes_quota = 5
WHERE tier = 'free' AND recipes_quota != 5;

COMMENT ON COLUMN public.user_entitlements.recipes_quota IS
  'Number of recipes allowed per period. Free tier: 5 per calendar day (local midnight). Pro tier: unlimited.';

-- 2) Helper: get_user_current_usage with local-midnight support
CREATE OR REPLACE FUNCTION get_user_current_usage(
  p_user_id UUID,
  p_tz_offset_minutes INT DEFAULT 0
)
RETURNS TABLE (
  recipes_used INT,
  images_used INT,
  period_start TIMESTAMPTZ,
  period_end TIMESTAMPTZ
)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_period_start TIMESTAMPTZ;
  v_period_end TIMESTAMPTZ;
  v_tier TEXT;
  v_local_now TIMESTAMPTZ;
  v_local_day_start TIMESTAMPTZ;
BEGIN
  -- Get user's billing period and tier from entitlements
  SELECT current_period_start, current_period_end, tier
  INTO v_period_start, v_period_end, v_tier
  FROM user_entitlements
  WHERE user_id = p_user_id;

  -- For free tier (or missing entitlement), use local-midnight day window
  IF v_period_start IS NULL OR v_tier = 'free' THEN
    v_local_now := NOW() - (p_tz_offset_minutes || ' minutes')::INTERVAL;
    v_local_day_start := date_trunc('day', v_local_now);
    v_period_start := v_local_day_start + (p_tz_offset_minutes || ' minutes')::INTERVAL;
    v_period_end := v_period_start + INTERVAL '1 day';
  END IF;

  RETURN QUERY
  SELECT
    COALESCE(COUNT(*)::INT, 0) AS recipes_used,
    0::INT AS images_used,
    v_period_start AS period_start,
    v_period_end AS period_end
  FROM recipe_generations
  WHERE user_id = p_user_id
    AND created_at >= v_period_start
    AND created_at < v_period_end;
END;
$$;

-- 3) check_and_consume_usage with local-midnight support
CREATE OR REPLACE FUNCTION public.check_and_consume_usage(
  p_user_id UUID,
  p_feature TEXT DEFAULT 'recipe_package',
  p_cost INT DEFAULT 1,
  p_return_extended BOOLEAN DEFAULT FALSE,
  p_tz_offset_minutes INT DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_entitlement RECORD;
  v_usage_count INT := 0;
  v_limit INT;
  v_ok BOOLEAN := FALSE;
  v_exhausted BOOLEAN := FALSE;
  v_period_start TIMESTAMPTZ;
  v_period_end TIMESTAMPTZ;
  normalized_tier TEXT;
  v_recipes_remaining INT;
  v_local_now TIMESTAMPTZ;
  v_local_day_start TIMESTAMPTZ;
BEGIN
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

  SELECT * INTO v_entitlement
  FROM public.user_entitlements
  WHERE user_id = p_user_id;

  IF v_entitlement IS NULL THEN
    v_local_now := NOW() - (p_tz_offset_minutes || ' minutes')::INTERVAL;
    v_local_day_start := date_trunc('day', v_local_now);
    v_period_start := v_local_day_start + (p_tz_offset_minutes || ' minutes')::INTERVAL;
    v_period_end := v_period_start + INTERVAL '1 day';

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
      5,
      3,
      true,
      v_period_start,
      v_period_end
    )
    RETURNING * INTO v_entitlement;
  END IF;

  normalized_tier := v_entitlement.tier;
  IF v_entitlement.tier = 'pro' THEN
    normalized_tier := 'premium';
  END IF;

  IF normalized_tier = 'unlimited' THEN
    v_limit := 999999;
    v_ok := TRUE;
  ELSIF normalized_tier = 'premium' THEN
    v_period_start := v_entitlement.current_period_start;
    v_period_end := v_entitlement.current_period_end;
    v_limit := 75;

    SELECT COUNT(*) INTO v_usage_count
    FROM public.recipe_generations
    WHERE user_id = p_user_id
      AND created_at >= v_period_start
      AND created_at < v_period_end;
  ELSE
    v_limit := 5;
    v_local_now := NOW() - (p_tz_offset_minutes || ' minutes')::INTERVAL;
    v_local_day_start := date_trunc('day', v_local_now);
    v_period_start := v_local_day_start + (p_tz_offset_minutes || ' minutes')::INTERVAL;
    v_period_end := v_period_start + INTERVAL '1 day';

    SELECT COUNT(*) INTO v_usage_count
    FROM public.recipe_generations
    WHERE user_id = p_user_id
      AND created_at >= v_period_start
      AND created_at < v_period_end;
  END IF;

  IF normalized_tier != 'unlimited' THEN
    IF (v_usage_count + p_cost) > v_limit THEN
      v_exhausted := TRUE;
      v_ok := FALSE;
    ELSE
      v_ok := TRUE;
      INSERT INTO public.recipe_generations (user_id, feature)
      VALUES (p_user_id, p_feature);
    END IF;
  END IF;

  IF normalized_tier = 'unlimited' THEN
    v_recipes_remaining := NULL;
  ELSE
    v_recipes_remaining := GREATEST(0, v_limit - v_usage_count);
  END IF;

  IF NOT p_return_extended THEN
    RETURN jsonb_build_object('ok', v_ok);
  END IF;

  RETURN jsonb_build_object(
    'ok', v_ok,
    'feature', p_feature,
    'recipes_remaining', v_recipes_remaining,
    'images_remaining', NULL,
    'exhausted', v_exhausted,
    'period_end', CASE
      WHEN normalized_tier = 'free' THEN v_period_end
      ELSE v_entitlement.current_period_end
    END,
    'tier', normalized_tier
  );
END;
$$;

-- 4) can_user_generate_recipe with local-midnight support
CREATE OR REPLACE FUNCTION public.can_user_generate_recipe(
  p_user_id UUID,
  p_tz_offset_minutes INT DEFAULT 0
)
RETURNS TABLE (
  allowed BOOLEAN,
  reason TEXT,
  recipes_used INT,
  recipes_quota INT,
  images_used INT,
  images_quota INT,
  billing_status TEXT,
  is_over_quota BOOLEAN
)
AS $$
DECLARE
  v_entitlement RECORD;
  v_usage RECORD;
  v_user_status TEXT;
  v_hard_cap_recipes INT := 1000;
  v_local_now TIMESTAMPTZ;
  v_local_day_start TIMESTAMPTZ;
  v_period_start TIMESTAMPTZ;
  v_period_end TIMESTAMPTZ;
BEGIN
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

  SELECT * INTO v_entitlement
  FROM user_entitlements
  WHERE user_id = p_user_id;

  IF NOT FOUND THEN
    v_local_now := NOW() - (p_tz_offset_minutes || ' minutes')::INTERVAL;
    v_local_day_start := date_trunc('day', v_local_now);
    v_period_start := v_local_day_start + (p_tz_offset_minutes || ' minutes')::INTERVAL;
    v_period_end := v_period_start + INTERVAL '1 day';

    INSERT INTO user_entitlements (user_id, tier, recipes_quota, images_quota, current_period_start, current_period_end)
    VALUES (
      p_user_id,
      'free',
      5,
      3,
      v_period_start,
      v_period_end
    )
    RETURNING * INTO v_entitlement;
  END IF;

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

  SELECT * INTO v_usage
  FROM get_user_current_usage(p_user_id, p_tz_offset_minutes);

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

-- 5) get_user_generation_context with local-midnight support
CREATE OR REPLACE FUNCTION get_user_generation_context(
  p_user_id UUID,
  p_feature TEXT DEFAULT 'recipe_package',
  p_cost INT DEFAULT 1,
  p_tz_offset_minutes INT DEFAULT 0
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
)
AS $$
DECLARE
  v_entitlement RECORD;
  v_usage RECORD;
  v_normalized_tier TEXT;
  v_is_unlimited BOOLEAN;
  v_rate_limit_count INT;
  v_rate_limit_window INT;
  v_local_now TIMESTAMPTZ;
  v_local_day_start TIMESTAMPTZ;
  v_period_start TIMESTAMPTZ;
  v_period_end TIMESTAMPTZ;
BEGIN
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

  IF NOT FOUND THEN
    v_local_now := NOW() - (p_tz_offset_minutes || ' minutes')::INTERVAL;
    v_local_day_start := date_trunc('day', v_local_now);
    v_period_start := v_local_day_start + (p_tz_offset_minutes || ' minutes')::INTERVAL;
    v_period_end := v_period_start + INTERVAL '1 day';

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
      5,
      0,
      false,
      v_period_start,
      v_period_end
    )
    RETURNING *
    INTO v_entitlement;
  END IF;

  v_normalized_tier := CASE
    WHEN v_entitlement.tier IN ('pro', 'unlimited', 'unlimited_monthly') THEN 'pro'
    ELSE 'free'
  END;

  v_is_unlimited := v_normalized_tier = 'pro';

  DECLARE
    v_recipes_remaining INT;
    v_images_remaining INT;
    v_allowed BOOLEAN := true;
    v_reason TEXT := 'allowed';
    v_is_over_quota BOOLEAN := false;
  BEGIN
    IF v_normalized_tier = 'free' THEN
      v_local_now := NOW() - (p_tz_offset_minutes || ' minutes')::INTERVAL;
      v_local_day_start := date_trunc('day', v_local_now);
      v_period_start := v_local_day_start + (p_tz_offset_minutes || ' minutes')::INTERVAL;
      v_period_end := v_period_start + INTERVAL '1 day';
    ELSE
      v_period_start := v_entitlement.current_period_start;
      v_period_end := v_entitlement.current_period_end;
    END IF;

    SELECT
      COALESCE(COUNT(*), 0)::INT as recipes_used,
      0::INT as images_used
    INTO v_usage
    FROM recipe_generations
    WHERE user_id = p_user_id
      AND created_at >= v_period_start
      AND created_at < v_period_end;

    IF v_usage IS NULL THEN
      v_usage.recipes_used := 0;
      v_usage.images_used := 0;
    END IF;

    v_rate_limit_window := FLOOR(EXTRACT(EPOCH FROM NOW()) / 60)::INT;
    SELECT COALESCE(count, 0)
    INTO v_rate_limit_count
    FROM rate_limits
    WHERE scope = 'user:' || p_user_id || ':' || v_rate_limit_window;

    IF v_entitlement.billing_status = 'delinquent' THEN
      v_allowed := false;
      v_reason := 'billing_delinquent';
      v_is_over_quota := true;
    ELSIF v_entitlement.billing_status = 'banned' THEN
      v_allowed := false;
      v_reason := 'user_banned';
      v_is_over_quota := true;
    ELSIF v_rate_limit_count >= 10 THEN
      v_allowed := false;
      v_reason := 'rate_limited';
      v_is_over_quota := false;
    ELSIF NOT v_is_unlimited THEN
      v_recipes_remaining := GREATEST(0, v_entitlement.recipes_quota - v_usage.recipes_used);
      v_images_remaining := GREATEST(0, v_entitlement.images_quota - v_usage.images_used);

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
      v_recipes_remaining := 999999;
      v_images_remaining := 999999;
    END IF;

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
      v_period_end,
      v_rate_limit_count >= 10;
  END;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6) get_usage_status and get_usage_status_detailed with local-midnight support
CREATE OR REPLACE FUNCTION public.get_usage_status(
  p_user_id UUID,
  p_tz_offset_minutes INT DEFAULT 0
)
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
SET search_path = 'public'
AS $$
DECLARE
  v_entitlement RECORD;
  v_usage_count INT := 0;
  v_period_start TIMESTAMPTZ;
  v_period_end TIMESTAMPTZ;
  normalized_tier TEXT;
  v_local_now TIMESTAMPTZ;
  v_local_day_start TIMESTAMPTZ;
BEGIN
  SELECT * INTO v_entitlement
  FROM public.user_entitlements
  WHERE user_id = p_user_id;

  IF v_entitlement IS NULL THEN
    v_local_now := NOW() - (p_tz_offset_minutes || ' minutes')::INTERVAL;
    v_local_day_start := date_trunc('day', v_local_now);
    v_period_start := v_local_day_start + (p_tz_offset_minutes || ' minutes')::INTERVAL;
    v_period_end := v_period_start + INTERVAL '1 day';

    RETURN QUERY SELECT
      'free'::TEXT,
      5::INT,
      0::INT,
      false::BOOLEAN,
      NULL::INT,
      NULL::INT,
      true::BOOLEAN,
      v_period_end::TIMESTAMPTZ;
    RETURN;
  END IF;

  normalized_tier := v_entitlement.tier;
  IF v_entitlement.tier = 'pro' THEN
    normalized_tier := 'premium';
  END IF;

  IF normalized_tier = 'unlimited' THEN
    v_usage_count := 0;
  ELSIF normalized_tier = 'premium' THEN
    v_period_start := v_entitlement.current_period_start;
    v_period_end := v_entitlement.current_period_end;
    SELECT COUNT(*) INTO v_usage_count
    FROM public.recipe_generations
    WHERE user_id = p_user_id
      AND created_at >= v_period_start
      AND created_at < v_entitlement.current_period_end;
  ELSE
    v_local_now := NOW() - (p_tz_offset_minutes || ' minutes')::INTERVAL;
    v_local_day_start := date_trunc('day', v_local_now);
    v_period_start := v_local_day_start + (p_tz_offset_minutes || ' minutes')::INTERVAL;
    v_period_end := v_period_start + INTERVAL '1 day';

    SELECT COUNT(*) INTO v_usage_count
    FROM public.recipe_generations
    WHERE user_id = p_user_id
      AND created_at >= v_period_start
      AND created_at < v_period_end;
  END IF;

  RETURN QUERY SELECT
    normalized_tier,
    CASE
      WHEN normalized_tier = 'unlimited' THEN NULL
      WHEN normalized_tier = 'premium' THEN 75
      ELSE 5
    END,
    CASE
      WHEN normalized_tier = 'unlimited' THEN NULL
      ELSE v_usage_count
    END,
    (normalized_tier = 'unlimited')::BOOLEAN,
    NULL::INT,
    NULL::INT,
    true::BOOLEAN,
    CASE
      WHEN normalized_tier = 'free' THEN v_period_end
      ELSE v_entitlement.current_period_end
    END;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_usage_status_detailed(
  p_user_id UUID,
  p_tz_offset_minutes INT DEFAULT 0
)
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
)
AS $$
DECLARE
  v_entitlement RECORD;
  v_usage RECORD;
  v_overage_cost DECIMAL(10, 2) := 0;
  v_is_over_quota BOOLEAN := false;
  v_period_start TIMESTAMPTZ;
  v_period_end TIMESTAMPTZ;
  v_local_now TIMESTAMPTZ;
  v_local_day_start TIMESTAMPTZ;
BEGIN
  SELECT * INTO v_entitlement
  FROM public.user_entitlements
  WHERE user_id = p_user_id;

  IF v_entitlement IS NULL THEN
    v_local_now := NOW() - (p_tz_offset_minutes || ' minutes')::INTERVAL;
    v_local_day_start := date_trunc('day', v_local_now);
    v_period_start := v_local_day_start + (p_tz_offset_minutes || ' minutes')::INTERVAL;
    v_period_end := v_period_start + INTERVAL '1 day';

    RETURN QUERY SELECT
      'free'::TEXT,
      v_period_start::TIMESTAMPTZ,
      v_period_end::TIMESTAMPTZ,
      0::INT,
      0::INT,
      5::INT,
      3::INT,
      v_period_end::TIMESTAMPTZ,
      0::DECIMAL,
      NULL::TEXT,
      false::BOOLEAN;
    RETURN;
  END IF;

  SELECT * INTO v_usage
  FROM get_user_current_usage(p_user_id, p_tz_offset_minutes);

  v_period_start := v_usage.period_start;
  v_period_end := v_usage.period_end;

  IF v_usage.recipes_used >= v_entitlement.recipes_quota OR
     v_entitlement.billing_status = 'delinquent' THEN
    v_is_over_quota := true;
  END IF;

  IF v_is_over_quota THEN
    v_overage_cost := (v_usage.recipes_used - v_entitlement.recipes_quota) * 0.01 +
                      GREATEST(0, v_usage.images_used - v_entitlement.images_quota) * 0.05;
    v_overage_cost := GREATEST(0, v_overage_cost);
  END IF;

  RETURN QUERY SELECT
    v_entitlement.tier,
    v_period_start,
    v_period_end,
    v_usage.recipes_used,
    v_usage.images_used,
    v_entitlement.recipes_quota,
    v_entitlement.images_quota,
    v_period_end,
    v_overage_cost,
    v_entitlement.billing_status,
    v_is_over_quota;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public';
