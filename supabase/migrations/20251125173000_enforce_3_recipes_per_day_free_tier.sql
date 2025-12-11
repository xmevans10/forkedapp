-- Enforce 3 recipes per day for free tier users
-- Changes the default quota from 10 to 3 recipes per calendar day
-- Updates existing free tier users and changes period calculation from rolling 24 hours to calendar day

-- Update table default to 3 recipes per day
ALTER TABLE user_entitlements ALTER COLUMN recipes_quota SET DEFAULT 3;

-- Update existing free tier users to have 3 recipes quota instead of 10
UPDATE user_entitlements SET recipes_quota = 3 WHERE tier = 'free' AND recipes_quota != 3;

-- Add comment documenting the change
COMMENT ON COLUMN user_entitlements.recipes_quota IS 'Number of recipes allowed per period. Free tier: 3 per calendar day. Pro tier: unlimited.';

-- Note: The functions have been updated in separate migration files to use calendar day
-- instead of rolling 24-hour windows for free tier users. The changes ensure that:
-- 1. Free tier users get exactly 3 recipes per calendar day (resets at midnight)
-- 2. All functions consistently use date_trunc('day', NOW()) for period start
-- 3. Default entitlements are created with recipes_quota = 3
-- 4. Stripe webhooks set recipes_quota = 3 when downgrading to free tier









