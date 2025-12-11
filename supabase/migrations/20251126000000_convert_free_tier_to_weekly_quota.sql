-- Convert free tier from 3 recipes per day to 7 recipes per ISO week
-- Changes the default quota and updates existing free tier users
-- ISO week: Monday 00:00 UTC start, 7-day rolling window

-- Update table default to 7 recipes per ISO week
ALTER TABLE user_entitlements ALTER COLUMN recipes_quota SET DEFAULT 7;

-- Update existing free tier users to have 7 recipes quota instead of 3
UPDATE user_entitlements SET recipes_quota = 7 WHERE tier = 'free' AND recipes_quota = 3;

-- Add comment documenting the change
COMMENT ON COLUMN user_entitlements.recipes_quota IS 'Number of recipes allowed per period. Free tier: 7 per ISO week (Monday 00:00 UTC reset). Pro tier: unlimited.';

-- Note: The functions have been updated in separate migration files to use ISO week
-- instead of calendar day windows for free tier users. The changes ensure that:
-- 1. Free tier users get exactly 7 recipes per ISO week (resets Monday 00:00 UTC)
-- 2. All functions consistently use date_trunc('week', NOW()) for period start
-- 3. Default entitlements are created with recipes_quota = 7
-- 4. Stripe webhooks set recipes_quota = 7 when downgrading to free tier








