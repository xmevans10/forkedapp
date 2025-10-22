# Migration Repair QA Protocol

**Date Created:** October 17, 2025  
**Purpose:** Verify the repaired migration pipeline successfully syncs local drafts to Supabase  
**Related:** `temp/MIGRATION_FAILURE_ANALYSIS.2025-01-17.md`, `docs/plans/plan-migration-system.md`

---

## Pre-Flight Checklist

- [ ] **Database constraint verified**: Run `/temp/verify-constraint.2025-10-17.sql` in Supabase SQL Editor
- [ ] **Expected result**: Constraint `recipes_user_temp_id_unique` exists on `(user_id, client_temp_id)`
- [ ] **Code changes deployed**: 
  - ✅ Duplicate handling enhanced in `services/recipes.ts`
  - ✅ Telemetry fix verified in `stores/recipeStore.ts:561`
  - ✅ Migration guard reset button added to diagnostics screen
  - ✅ Debug logging added to migration loop
  - ✅ Unit tests created for validation edge cases

---

## QA Test Steps

### Step 1: Prepare Test Environment

1. Open React Native app in iOS Simulator or device
2. Ensure user is authenticated (sign in if needed)
3. Navigate to **Diagnostics** screen (from settings or profile)
4. Note current recipe counts:
   - Local Pending: ____
   - Drafts (DB): ____
   - Published (DB): ____

### Step 2: Reset Migration Guard

1. In Diagnostics screen, tap **"🔄 Reset Migration Guard"**
2. Confirm the action
3. Expected: "Migration guard cleared. You can now retry migration."

### Step 3: Execute Migration

1. Tap **"Migrate to Database"** button
2. Confirm migration prompt
3. **Monitor console logs** - capture the following output:
   - `[Migration] Starting migration of X local recipes to DB...`
   - Per-recipe logs showing prompt state and sanitization
   - Final summary: `[Migration] Complete: X migrated, Y sanitized, Z failed, W quarantined`

### Step 4: Verify Results

**A. Console Output Validation**

Capture and verify:
- [ ] No "Too small: expected string to have >=1 characters" errors
- [ ] No `42P10` constraint errors
- [ ] Debug logs show `[Migration] Processing recipe:` with prompt details
- [ ] Debug logs show `[Migration] Post-sanitization prompt:` for valid recipes
- [ ] Quarantined count matches actual number of invalid recipes

**B. Telemetry Verification**

Check telemetry events emitted:
- [ ] `migration_started` with `total` count
- [ ] `migration_item_sanitized` for recipes needing sanitization
- [ ] `draft_backfilled_to_db` for each successful migration
- [ ] `migration_item_skipped` or `migration_item_error` for failures
- [ ] `migration_completed` with accurate `migrated`, `failed`, `sanitized`, `quarantined` counts

**C. Database Verification**

1. Open Supabase dashboard SQL Editor
2. Run query:
   ```sql
   SELECT 
     id, 
     title, 
     prompt, 
     client_temp_id, 
     is_public,
     created_at
   FROM recipes
   WHERE user_id = '<your-user-id>'
     AND is_public = false
   ORDER BY created_at DESC;
   ```
3. Verify:
   - [ ] All migrated recipes appear in results
   - [ ] `client_temp_id` is populated for each migrated recipe
   - [ ] `prompt` field is non-empty for all records
   - [ ] `is_public = false` (drafts)

**D. App State Verification**

Back in Diagnostics screen:
1. Tap **"Refresh Counts"**
2. Verify updated counts:
   - Local Pending: should be 0 (or only quarantined recipes remaining)
   - Drafts (DB): should equal number of migrated recipes
3. Check Data Quality section:
   - Malformed Records: should be 0 after sanitization

### Step 5: Test Idempotency (Retry Migration)

1. Without resetting guard, tap **"🔄 Reset Migration Guard"** again
2. Tap **"Migrate to Database"** again
3. Expected behavior:
   - [ ] Migration runs without errors
   - [ ] Console shows `[Insert] Duplicate client_temp_id detected - fetching existing recipe`
   - [ ] No new database records created (verify count unchanged)
   - [ ] Migration completes with "0 migrated" (all already synced)

---

## Success Criteria

✅ **All recipes migrated or quarantined with clear reason**  
✅ **No 42P10 constraint errors**  
✅ **No "Too small" prompt validation errors**  
✅ **Telemetry reflects accurate counts (especially quarantined)**  
✅ **Retry migration is idempotent (no duplicates)**  
✅ **Database contains all expected recipes with valid data**

---

## Failure Scenarios

### If Migration Still Fails

1. **Capture full console output** and save to this directory
2. **Take screenshots** of:
   - Diagnostics screen showing counts
   - Error messages (if any)
   - Supabase table contents
3. **Check for new error types** not covered by this fix
4. **Review quarantined recipes** for patterns

### Rollback Steps

If critical issues arise:
1. Database records are isolated (drafts only, not published)
2. Local recipes remain in AsyncStorage (no data loss)
3. Can delete test records from Supabase:
   ```sql
   DELETE FROM recipes 
   WHERE user_id = '<your-user-id>' 
     AND is_public = false
     AND client_temp_id IS NOT NULL;
   ```

---

## Evidence to Capture

Save the following to this directory:

1. **Console logs**: Full migration output (copy/paste into `migration-repair-logs-[timestamp].txt`)
2. **Screenshots**:
   - Pre-migration diagnostics screen
   - Post-migration diagnostics screen
   - Supabase query results
3. **Telemetry snapshot**: JSON dump of telemetry events if available
4. **Summary report**: Complete this template:

```markdown
## QA Execution Summary

**Date:** [YYYY-MM-DD]  
**Tester:** [Name]  
**Environment:** [iOS Simulator / Physical Device]

### Results
- Local recipes before migration: __
- Successfully migrated: __
- Failed: __
- Sanitized: __
- Quarantined: __

### Issues Found
- [ ] None - all tests passed
- [ ] Issue 1: [description]
- [ ] Issue 2: [description]

### Console Output Location
- File: `migration-repair-logs-[timestamp].txt`

### Screenshots
- Pre-migration: `screenshot-pre-migration.png`
- Post-migration: `screenshot-post-migration.png`
- Database: `screenshot-supabase-results.png`

### Sign-off
✅ Migration pipeline repair verified and working as expected.
```

---

## Post-QA Actions

After successful QA:
1. ✅ Mark `run-qa-protocol` todo as completed
2. ✅ Remove debug logging (Phase 8)
3. ✅ Update `MIGRATION_FAILURE_ANALYSIS.2025-01-17.md` with resolution
4. Consider: Add automated tests for migration flow if test Supabase instance available

