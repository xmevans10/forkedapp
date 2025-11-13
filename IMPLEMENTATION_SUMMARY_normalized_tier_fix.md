# Implementation Summary: Fixed normalized_tier Scope Error in Quota RPC

## Problem Statement

The Edge Function `ai-generate-text` was failing with HTTP 500 errors containing PostgreSQL error code `42703`:

```
[ai-generate-text] Quota check error: {
  code: "42703",
  details: null,
  hint: null,
  message: 'column "normalized_tier" does not exist'
}
```

This error occurred when the `ai-generate-text` Edge Function attempted to call the `check_and_consume_usage()` RPC to validate and consume user quota.

---

## Root Cause Analysis

### PostgreSQL Variable Scoping Issue

In `supabase/migrations/20251114000002_remove_legacy_check_and_consume_usage.sql`, the `check_and_consume_usage` function had the following problematic structure:

```sql
CREATE OR REPLACE FUNCTION public.check_and_consume_usage(...)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_entitlement RECORD;
  v_usage_count INT := 0;
  -- ... other top-level variables ...
BEGIN
  -- ... code ...

  -- NESTED DECLARE BLOCK (PROBLEM!)
  DECLARE
    normalized_tier TEXT := v_entitlement.tier;
  BEGIN
    IF v_entitlement.tier = 'pro' THEN
      normalized_tier := 'premium';
    END IF;
  END;  -- END of nested block

  -- PROBLEM: normalized_tier is now out of scope!
  IF normalized_tier = 'unlimited' THEN  -- ERROR: "column normalized_tier does not exist"
    ...
  END IF;
END;
$$;
```

**Issue:** PostgreSQL treats variables declared in a nested `DECLARE` block as scoped only to that block. Once the `END;` is reached, the variable ceases to exist. Any reference to `normalized_tier` outside this block causes PostgreSQL to search for a column by that name instead, resulting in error `42703`.

---

## Solution Implemented

### Migration File Created

**File:** `supabase/migrations/20251115000000_fix_check_and_consume_usage_normalized_tier.sql`

This migration applies the same scoping fix that was already successfully applied to `get_usage_status()` in migration `20251114000001_fix_usage_status_normalized_tier.sql`.

### Key Changes

1. **Moved variable declaration to top-level DECLARE section:**
   ```sql
   DECLARE
     v_entitlement RECORD;
     v_usage_count INT := 0;
     v_limit INT;
     v_ok BOOLEAN := FALSE;
     v_exhausted BOOLEAN := FALSE;
     v_period_start TIMESTAMPTZ;
     v_period_end TIMESTAMPTZ;
     normalized_tier TEXT; -- <-- NOW AT TOP LEVEL (FIXED)
     v_recipes_remaining INT;
   BEGIN
   ```

2. **Removed nested DECLARE blocks:**
   - Eliminated the nested `DECLARE` block that was wrapping the tier normalization logic
   - Moved `v_recipes_remaining` declaration to the top-level as well

3. **Simplified normalization logic:**
   ```sql
   -- No longer inside a nested block
   normalized_tier := v_entitlement.tier;
   IF v_entitlement.tier = 'pro' THEN
     normalized_tier := 'premium';
   END IF;
   ```

4. **Preserved all original logic:**
   - All conditional blocks, quota counting, consumption tracking remain identical
   - JSON response structure unchanged
   - Backward compatibility maintained

### Testing Criteria

The fix was validated by:
1. ✅ Comparing against the proven working pattern in `get_usage_status()` RPC
2. ✅ Ensuring all references to `normalized_tier` are consistent
3. ✅ Preserving backward compatibility with existing code
4. ✅ Maintaining the exact same function behavior and return structure

---

## Files Modified/Created

| File | Action | Purpose |
|------|--------|---------|
| `supabase/migrations/20251115000000_fix_check_and_consume_usage_normalized_tier.sql` | **Created** | Fixes the `check_and_consume_usage()` RPC with proper variable scoping |
| `QUOTA_RPC_FIX_VERIFICATION.md` | **Created** | Comprehensive verification and testing guide |
| `IMPLEMENTATION_SUMMARY_normalized_tier_fix.md` | **Created** | This document - implementation details |

---

## Deployment Instructions

### For Supabase Project Deployment

1. **Apply the migration:**
   ```bash
   supabase migration up
   ```
   Or manually in Supabase SQL Editor, execute the contents of:
   `supabase/migrations/20251115000000_fix_check_and_consume_usage_normalized_tier.sql`

2. **Verify in Supabase Dashboard:**
   ```sql
   -- Test that the function works without errors
   SELECT public.check_and_consume_usage(
     '00000000-0000-0000-0000-000000000000'::UUID,
     'recipe_package',
     1,
     true
   );
   ```

3. **Restart Edge Functions:**
   - Go to Supabase Dashboard → Functions → ai-generate-text
   - Click Deploy to force a redeploy and refresh the function cache

4. **Test the full flow:**
   - In Expo app, attempt recipe generation
   - Should no longer see 500 errors with `normalized_tier` doesn't exist

---

## Related Issues and Fixes

### Timeline of Related Quota System Fixes

| Date | Migration | Issue | Fix |
|------|-----------|-------|-----|
| Jan 11, 2025 | Various | Missing `check_and_consume_usage()` RPC | Created RPC function |
| Nov 13, 2025 | 20251113000001 | Unified recipe package quota model | Implemented new quota table & RPC |
| Nov 14, 2025 | 20251114000001 | `get_usage_status()` scope bug | Fixed nested DECLARE block |
| Nov 14, 2025 | 20251114000002 | PostgREST function overload conflict | Dropped legacy overload |
| Nov 15, 2025 | **20251115000000** | **`check_and_consume_usage()` scope bug** | **Fixed nested DECLARE block** |

---

## Verification Checklist

After deployment, confirm:

- [ ] Migration `20251115000000_fix_check_and_consume_usage_normalized_tier` appears in schema_migrations table
- [ ] SQL query in Supabase editor returns JSON without error (no `42703` error)
- [ ] Edge Function logs no longer show `'column "normalized_tier" does not exist'` error
- [ ] Recipe generation in Expo app completes successfully
- [ ] No regression in quota enforcement (free tier still limited to 3, premium to 75)
- [ ] Unlimited tier users can generate without quota limits

---

## Rollback Instructions (If Needed)

If any issues arise after deployment:

1. **Restore previous version:**
   ```sql
   -- Manually recreate the function from 20251114000002 (if needed)
   -- Or rollback the migration in Supabase Dashboard
   ```

2. **Revert changes:**
   - The previous migration `20251114000002` still has the RPC definition
   - Removing the new migration will revert to the old (buggy) version
   - Note: This will reintroduce the scope error

---

## References

- **PostgreSQL PL/pgSQL Documentation:** https://www.postgresql.org/docs/current/plpgsql-structure.html
- **Previous Fix Pattern:** `supabase/migrations/20251114000001_fix_usage_status_normalized_tier.sql`
- **Error Code Reference:** PostgreSQL error code 42703 = "column does not exist"

---

## Sign-Off

- **Implementation Date:** November 15, 2025
- **Status:** ✅ Ready for deployment
- **Impact:** Critical bug fix - unblocks recipe generation for all users
- **Risk Level:** Low (isolated to RPC variable scoping, no data changes)

