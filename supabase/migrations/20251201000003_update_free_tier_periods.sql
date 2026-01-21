-- Update existing free-tier users' period fields to align with ISO weeks
-- Existing users may have stale current_period_start/end values from old daily/monthly policies
-- This ensures all free-tier users have ISO week-aligned periods for correct reset calculations

UPDATE public.user_entitlements
SET 
  current_period_start = date_trunc('week', NOW()),
  current_period_end = date_trunc('week', NOW()) + INTERVAL '7 days'
WHERE tier = 'free'
  AND (
    -- Update if period_start is not aligned with ISO week start
    current_period_start IS NULL
    OR current_period_start != date_trunc('week', current_period_start)
    OR current_period_end IS NULL
    OR current_period_end != date_trunc('week', current_period_start) + INTERVAL '7 days'
  );

-- Add comment documenting the update
COMMENT ON COLUMN public.user_entitlements.current_period_start IS 'Period start time. For free tier: ISO week start (Monday 00:00 UTC). For pro tier: billing period start.';
COMMENT ON COLUMN public.user_entitlements.current_period_end IS 'Period end time. For free tier: ISO week end (Monday 00:00 UTC + 7 days). For pro tier: billing period end.';


