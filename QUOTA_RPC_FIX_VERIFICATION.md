# Quota RPC Fix Verification Guide

## Overview

This document outlines how to verify that the `normalized_tier` scope fix has been successfully applied to the `check_and_consume_usage` RPC function.

**Migration:** `supabase/migrations/20251115000000_fix_check_and_consume_usage_normalized_tier.sql`

**Issue Fixed:** PostgreSQL error `column "normalized_tier" does not exist` when the Edge Function `ai-generate-text` attempts to call the quota check RPC.

---

## Verification Steps

### 1. Database-Level Verification (Supabase SQL Editor)

After the migration is applied, run the following SQL queries in the Supabase SQL Editor to verify the function compiles and executes without errors.

#### Test 1: Direct RPC Call with Extended Return

```sql
-- Test with a known user ID (replace with an actual user ID from your system)
SELECT public.check_and_consume_usage(
  '00000000-0000-0000-0000-000000000000'::UUID,
  'recipe_package',
  1,
  true
) AS result;
```

**Expected Output:**
A JSON object like:
```json
{
  "ok": true,
  "feature": "recipe_package",
  "recipes_remaining": 3,
  "images_remaining": null,
  "exhausted": false,
  "period_end": null,
  "tier": "free"
}
```

Or if the function fails:
```json
{
  "ok": false,
  "error": "invalid_input",
  "feature": "recipe_package",
  "recipes_remaining": null,
  "exhausted": false,
  "period_end": null
}
```

**Success Criteria:** No PostgreSQL error about `column "normalized_tier" does not exist`

#### Test 2: RPC Call with Backward Compatibility (no extended return)

```sql
SELECT public.check_and_consume_usage(
  '00000000-0000-0000-0000-000000000000'::UUID,
  'recipe_package',
  1,
  false
) AS result;
```

**Expected Output:**
A minimal JSON object:
```json
{
  "ok": true
}
```

**Success Criteria:** Function executes without errors and returns a boolean-wrapped JSON result

#### Test 3: Check Function Definition

Verify the function was created with the correct scope:

```sql
-- View the function source code to confirm normalized_tier is in the main DECLARE block
SELECT prosrc FROM pg_proc
WHERE proname = 'check_and_consume_usage'
AND pronamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public');
```

Look for a line like:
```
normalized_tier TEXT; -- Declare at function level for proper scoping (FIXED)
```

in the DECLARE section at the beginning of the function, NOT inside a nested DECLARE block.

---

### 2. Edge Function-Level Verification (via Logs)

After verifying the database, test the end-to-end flow:

#### In Supabase Edge Functions Logs:

Navigate to **Functions** → **ai-generate-text** → **Logs** and check for:

**Before Fix (Errors Expected):**
```
[ai-generate-text] Quota check error: {
  code: "42703",
  details: null,
  hint: null,
  message: 'column "normalized_tier" does not exist'
}
```

**After Fix (Should Succeed):**
```
[ai-generate-text] Quota check result: {"ok":true,"feature":"recipe_package",...}
```

---

### 3. Application-Level Verification (Expo App)

Once the migration is applied to production, test the recipe generation flow:

#### Step-by-step in the Expo App:

1. Open the app and ensure you're logged in
2. Navigate to the **Create** tab
3. Enter a recipe prompt (e.g., "grilled vegetables")
4. Select an image style (e.g., "professional")
5. Tap **Generate**

**Expected Results (After Fix):**
- No "Edge Function returned a non-2xx status code" error
- Recipe generation completes successfully
- User sees the generated recipe and image

**Before Fix (What You'd See):**
- Error banner: "Edge Function returned a non-2xx status code"
- Recipe generation fails with status 500

---

## Troubleshooting

### If RPC Still Fails After Migration

1. **Check migration was applied:**
   ```sql
   SELECT version, name FROM schema_migrations 
   WHERE version >= '20251115000000' 
   ORDER BY version DESC 
   LIMIT 1;
   ```
   Should show `20251115000000 | fix_check_and_consume_usage_normalized_tier`

2. **Restart Edge Function Runtime:**
   - In Supabase dashboard, go to **Functions** → **ai-generate-text**
   - Click the **Deploy** button to force a redeploy
   - This ensures the function picks up the updated RPC definition

3. **Clear Browser Cache and Reload:**
   - If using Expo web version, clear browser cache
   - Restart the Expo development client on iOS/Android

### If You See "Function Not Found" Error

This means the migration hasn't been applied yet, or there's a database connection issue.

1. Check Supabase project status
2. Verify migration files in `supabase/migrations/`
3. Run `supabase migration list` to confirm pending migrations
4. Apply migrations manually if needed: `supabase migration up`

---

## Related Migrations

This fix references and complements:

- **`20251114000001_fix_usage_status_normalized_tier.sql`** - Applied the same scope fix to `get_usage_status()` RPC
- **`20251114000002_remove_legacy_check_and_consume_usage.sql`** - Removed overloaded function signatures (this is what introduced the scope bug)
- **`20251113000001_recipe_package_quota.sql`** - Introduced the unified recipe package quota model

---

## Documentation

For more information on PostgreSQL variable scoping in PL/pgSQL:
https://www.postgresql.org/docs/current/plpgsql-structure.html

---

## Sign-Off

- **Migration Date:** November 15, 2025
- **Issue:** `column "normalized_tier" does not exist`
- **Root Cause:** Variable declared in nested DECLARE block but used outside its scope
- **Fix Pattern:** Declare `normalized_tier` at top-level DECLARE section alongside other function variables
- **Status:** Ready for deployment

