# Give User Unlimited Credits - Instructions

## User ID
`cf5db65e-73ed-4d04-a6de-b2ff879ff1d5`

## Option 1: Supabase Dashboard (Recommended - No Service Key Needed)

1. Go to https://supabase.com/dashboard/project/xfredxwoohlabzvopfkw
2. Navigate to **SQL Editor**
3. Click **New Query**
4. Paste the following SQL:

```sql
-- Give user unlimited credits for development/testing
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
  'unlimited_dev',
  999999, -- Effectively unlimited recipes
  999999, -- Effectively unlimited images
  0,
  0,
  NOW(),
  NOW() + INTERVAL '1 year'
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
```

5. Click **Run** (or press Cmd+Enter)
6. Verify the result shows:
   - tier: `unlimited_dev`
   - recipes_quota: `999999`
   - images_quota: `999999`
   - recipes_used: `0`
   - images_used: `0`

## Option 2: Local Script (Requires Service Role Key)

If you have the Supabase service role key:

1. Add to `.env.local`:
```bash
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
```

2. Run the script:
```bash
npx tsx scripts/update-unlimited-credits.ts
```

## Option 3: Quick Fix via Table Editor

1. Go to https://supabase.com/dashboard/project/xfredxwoohlabzvopfkw/editor
2. Select `user_entitlements` table
3. Find row with `user_id = cf5db65e-73ed-4d04-a6de-b2ff879ff1d5` (or insert if missing)
4. Update fields:
   - `tier`: `unlimited_dev`
   - `recipes_quota`: `999999`
   - `images_quota`: `999999`
   - `recipes_used`: `0`
   - `images_used`: `0`
   - `period_end`: Set to 1 year from now
5. Save changes

## Verification

After updating, restart the app and check the diagnostics screen:
- Navigate to Diagnostics
- Look for "Gemini Billing Health" section
- Should show:
  - Recipes: `0 / 999999`
  - Images: `0 / 999999`

## Files Created

- `/temp/update-unlimited-credits.sql` - Raw SQL script
- `/scripts/update-unlimited-credits.ts` - TypeScript automation script
- This file - Instructions

## Next Steps

After granting unlimited credits:
1. Test recipe generation (text + image)
2. Verify no quota errors in logs
3. Generate 10+ test recipes with Flux images
4. Review Flux prompts in console logs (newly added logging)



