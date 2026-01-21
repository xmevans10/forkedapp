-- Fix get_user_current_usage to query recipe_generations instead of usage_logs
-- Critical fix: The function was querying the wrong table, causing incorrect usage counts
-- This aligns with the unified quota model that uses recipe_generations table

CREATE OR REPLACE FUNCTION get_user_current_usage(p_user_id UUID)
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
BEGIN
  -- Get user's billing period and tier from entitlements
  SELECT current_period_start, current_period_end, tier
  INTO v_period_start, v_period_end, v_tier
  FROM user_entitlements
  WHERE user_id = p_user_id;

  -- If no entitlement record, use ISO week for free tier default
  IF v_period_start IS NULL THEN
    v_period_start := date_trunc('week', NOW());
    v_period_end := date_trunc('week', NOW()) + INTERVAL '7 days';
    v_tier := 'free';
  -- Override billing periods for free tier to use ISO week
  ELSIF v_tier = 'free' THEN
    v_period_start := date_trunc('week', NOW());
    v_period_end := date_trunc('week', NOW()) + INTERVAL '7 days';
  END IF;

  -- Query recipe_generations table (unified quota model)
  -- Images are unified with recipes, so images_used is always 0
  RETURN QUERY
  SELECT
    COALESCE(COUNT(*)::INT, 0) AS recipes_used,
    0::INT AS images_used, -- Unified model: images counted as part of recipe_package
    v_period_start AS period_start,
    v_period_end AS period_end
  FROM recipe_generations
  WHERE user_id = p_user_id
    AND created_at >= v_period_start
    AND created_at < v_period_end;
END;
$$;


