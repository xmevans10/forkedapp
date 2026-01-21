-- Verify quota consistency after all fixes
-- This migration includes validation queries to ensure data integrity
-- Run these queries manually to verify, or use them in tests

-- 1. Verify all free-tier users have recipes_quota = 7
DO $$
DECLARE
  v_mismatched_count INT;
BEGIN
  SELECT COUNT(*) INTO v_mismatched_count
  FROM public.user_entitlements
  WHERE tier = 'free' AND recipes_quota != 7;

  IF v_mismatched_count > 0 THEN
    RAISE WARNING 'Found % free-tier users with recipes_quota != 7', v_mismatched_count;
  END IF;
END;
$$;

-- 2. Verify free-tier users have ISO week-aligned periods
-- Check that period_start is at ISO week boundary (Monday 00:00 UTC)
DO $$
DECLARE
  v_misaligned_count INT;
BEGIN
  SELECT COUNT(*) INTO v_misaligned_count
  FROM public.user_entitlements
  WHERE tier = 'free'
    AND (
      current_period_start IS NULL
      OR current_period_start != date_trunc('week', current_period_start)
      OR current_period_end IS NULL
      OR current_period_end != date_trunc('week', current_period_start) + INTERVAL '7 days'
    );

  IF v_misaligned_count > 0 THEN
    RAISE WARNING 'Found % free-tier users with misaligned ISO week periods', v_misaligned_count;
  END IF;
END;
$$;

-- 3. Create a view for easy quota verification (optional, for monitoring)
CREATE OR REPLACE VIEW quota_verification_summary AS
SELECT 
  tier,
  COUNT(*) as user_count,
  COUNT(*) FILTER (WHERE recipes_quota = 7) as users_with_quota_7,
  COUNT(*) FILTER (WHERE tier = 'free' AND recipes_quota != 7) as free_tier_mismatches,
  COUNT(*) FILTER (WHERE tier = 'free' AND current_period_start IS NOT NULL 
    AND current_period_start = date_trunc('week', current_period_start)) as free_tier_aligned_periods
FROM public.user_entitlements
GROUP BY tier;

-- Add helpful comment
COMMENT ON VIEW quota_verification_summary IS 'Summary view for verifying quota consistency. Check free_tier_mismatches and compare users_with_quota_7 to user_count for free tier.';


