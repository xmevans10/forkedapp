-- Create security-definer function for rate limit checking
-- Bypasses RLS for edge functions to check/increment rate limits

CREATE OR REPLACE FUNCTION check_rate_limit_secure(
  p_user_id UUID,
  p_limit_per_minute INT DEFAULT 10
)
RETURNS TABLE (
  allowed BOOLEAN,
  current_count INT,
  limit_count INT,
  window_reset_at TIMESTAMPTZ
) AS $$
DECLARE
  v_window_start INT;
  v_scope TEXT;
  v_current_count INT;
  v_reset_at TIMESTAMPTZ;
BEGIN
  -- Calculate current 1-minute window
  v_window_start := FLOOR(EXTRACT(EPOCH FROM NOW()) / 60)::INT;
  v_scope := 'user:' || p_user_id || ':' || v_window_start;
  v_reset_at := TO_TIMESTAMP((v_window_start + 1) * 60);

  -- Get current count
  SELECT COALESCE(count, 0)
  INTO v_current_count
  FROM rate_limits
  WHERE scope = v_scope;

  -- Check if limit exceeded
  IF v_current_count >= p_limit_per_minute THEN
    RETURN QUERY SELECT
      false,
      v_current_count,
      p_limit_per_minute,
      v_reset_at;
    RETURN;
  END IF;

  -- Increment count
  INSERT INTO rate_limits (scope, "window", count)
  VALUES (v_scope, v_window_start, 1)
  ON CONFLICT (scope, "window")
  DO UPDATE SET count = rate_limits.count + 1;

  -- Return success
  RETURN QUERY SELECT
    true,
    v_current_count + 1,
    p_limit_per_minute,
    v_reset_at;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION check_rate_limit_secure IS 'Security-definer function for rate limit checking, bypasses RLS for edge functions';
