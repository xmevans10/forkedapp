-- Fix legacy can_user_use_feature function to use correct quota defaults
-- This function in 021_create_billing_functions.sql still uses old defaults (10 recipes, monthly periods)
-- Update to use 7 recipes per ISO week for free tier

CREATE OR REPLACE FUNCTION can_user_use_feature(
  p_user_id UUID,
  p_feature TEXT,
  p_cost INT DEFAULT 1
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_entitlement RECORD;
  v_limit INT;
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

  -- If no entitlement record, create free tier default with ISO week periods
  IF v_entitlement IS NULL THEN
    INSERT INTO public.user_entitlements (user_id, tier, recipes_quota, images_quota, current_period_start, current_period_end)
    VALUES (
      p_user_id,
      'free',
      7, -- 7 per ISO week (updated from 10)
      3,
      date_trunc('week', NOW()), -- ISO week start (updated from monthly)
      date_trunc('week', NOW()) + INTERVAL '7 days' -- ISO week end (updated from monthly)
    )
    RETURNING * INTO v_entitlement;
  END IF;

  -- Apply tier-specific limits for certain features
  IF p_feature = 'text_generate' THEN
    -- Use recipes_quota for text generation
    IF v_entitlement.tier = 'pro' THEN
      v_limit := 999999; -- Unlimited for Pro
    ELSE
      v_limit := 7; -- free: 7 per ISO week (updated from 10)
    END IF;
  ELSIF p_feature = 'image_generate' THEN
    -- Use images_quota for image generation
    IF v_entitlement.unlimited_images THEN
      RETURN TRUE; -- Unlimited images for pro
    ELSIF v_entitlement.tier = 'pro' THEN
      v_limit := 999999;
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


