-- Give user cf5db65e-73ed-4d04-a6de-b2ff879ff1d5 unlimited credits
-- This script updates or inserts the entitlement for testing/development

INSERT INTO user_entitlements (
  user_id,
  tier,
  recipes_quota,
  images_quota,
  recipes_used,
  images_used,
  period_start,
  period_end
)
VALUES (
  'cf5db65e-73ed-4d04-a6de-b2ff879ff1d5',
  'unlimited_dev', -- Custom tier for development
  999999, -- Effectively unlimited recipes
  999999, -- Effectively unlimited images
  0, -- Reset usage
  0, -- Reset usage
  NOW(),
  NOW() + INTERVAL '1 year' -- Valid for 1 year
)
ON CONFLICT (user_id)
DO UPDATE SET
  tier = 'unlimited_dev',
  recipes_quota = 999999,
  images_quota = 999999,
  recipes_used = 0,
  images_used = 0,
  period_start = NOW(),
  period_end = NOW() + INTERVAL '1 year',
  updated_at = NOW();

-- Verify the update
SELECT 
  user_id,
  tier,
  recipes_quota,
  images_quota,
  recipes_used,
  images_used,
  period_start,
  period_end
FROM user_entitlements
WHERE user_id = 'cf5db65e-73ed-4d04-a6de-b2ff879ff1d5';



