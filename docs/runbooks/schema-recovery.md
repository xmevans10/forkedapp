# Schema Recovery Runbook

## Purpose
This runbook provides step-by-step instructions for recovering from Supabase schema issues, particularly missing columns or billing functions.

## When to Use This Runbook
- You see error code `42703` (column does not exist)
- You see error code `PGRST202` (function not found)
- Recipe generation fails with quota errors
- Diagnostics screen shows missing columns or functions
- Share flow fails with schema errors

## Phase 1: Verify Schema State

### 1.1 Check Column Presence

Run this query in Supabase SQL Editor:

```sql
SELECT column_name 
FROM information_schema.columns 
WHERE table_schema='public' 
  AND table_name='recipes'
  AND column_name IN ('meal_type', 'spice_level', 'course_type', 'custom_tags', 'caption');
```

**Expected Result**: All 5 columns should be present:
- `meal_type`
- `spice_level`
- `course_type`
- `custom_tags`
- `caption`

### 1.2 Check Function Presence

Run this query in Supabase SQL Editor:

```sql
SELECT proname 
FROM pg_proc 
WHERE proname IN (
  'get_user_current_usage',
  'can_user_generate_recipe',
  'can_user_generate_image'
);
```

**Expected Result**: All 3 functions should be present:
- `get_user_current_usage`
- `can_user_generate_recipe`
- `can_user_generate_image`

## Phase 2: Apply Missing Migrations

### 2.1 If Columns Are Missing

If `meal_type`, `spice_level`, `course_type`, or `custom_tags` are missing:

1. Open Supabase SQL Editor
2. Paste contents of `supabase/migrations/014_add_recipe_metadata_fields.sql`
3. Run the migration
4. Run: `SELECT pg_notify('pgrst','reload schema');`

If `caption` is missing:

1. Open Supabase SQL Editor
2. Paste contents of `supabase/migrations/015_add_recipe_caption.sql`
3. Run the migration
4. Run: `SELECT pg_notify('pgrst','reload schema');`

### 2.2 If Functions Are Missing

If any quota functions are missing:

1. Open Supabase SQL Editor
2. Paste **entire contents** of `supabase/migrations/021_create_billing_functions.sql`
3. Run the migration (all functions will be created)
4. Run: `SELECT pg_notify('pgrst','reload schema');`

**Important**: Migration 021 creates all three functions. You must run the entire file, not individual function definitions.

## Phase 3: Verify Recovery

### 3.1 Re-run Schema Checks

Re-run the queries from Phase 1 to confirm all columns and functions are now present.

### 3.2 Use Diagnostics Screen

1. Open app and navigate to Settings → Diagnostics
2. Check "Required Columns" section - all should show ✓
3. Check "Quota Functions" section - all should show ✓
4. If any show ✗, repeat Phase 2 steps

### 3.3 Test Recipe Generation

1. Generate a test recipe (e.g., "chocolate chip pancakes")
2. Confirm no quota errors
3. Confirm recipe saves successfully
4. Confirm share flow works without errors

## Runtime Safeguards

The app now includes automatic fail-safes:

### Column Guard
- File: `services/recipes.ts`
- Function: `throwIfMetadataColumnsMissing`
- Behavior: Detects 42703 errors and throws helpful error message with migration instructions

### Billing Fail-safe
- File: `services/billing.ts`
- Functions: `checkQuota`, `checkImageQuota`, `getUserUsage`
- Behavior: Detects PGRST202 errors and returns permissive defaults instead of blocking
- Telemetry: Logs `quota_function_missing` event for monitoring

## Common Issues

### Issue: "Column 'caption' does not exist"
**Solution**: Apply migration 015 (Phase 2.1)

### Issue: "Function 'can_user_generate_recipe' not found"
**Solution**: Apply migration 021 (Phase 2.2)

### Issue: Sync queue stuck with 42703 errors
**Solution**: 
1. Fix schema (Phase 2)
2. Open Diagnostics
3. Click "Clear Sync Queue"
4. Test new recipe generation

### Issue: Share flow fails immediately after recipe generation
**Solution**: 
1. Check Diagnostics for missing columns
2. Apply migrations 014 and 015
3. Clear sync queue
4. Retry recipe generation

## Monitoring

### Telemetry Events
- `quota_function_missing` - Billing function not found (PGRST202)
- `sync_queue_cleared` - Manual sync queue clear
- `schema_validation_failed` - Column check failed

### Console Logs
- `[Supabase] Recipe metadata columns missing` - Column guard triggered
- `[Billing] Quota function missing (PGRST202)` - Billing fail-safe triggered
- `[RecipeGeneration] Gemini response audit` - Ingredient structure logging

## Emergency Recovery

If the app is completely broken:

1. Open Diagnostics screen
2. Run "Clear All Local Data" (nuclear option)
3. Apply all missing migrations (Phase 2)
4. Re-run connection test
5. Test recipe generation from scratch

## Phase 5: Investigating Ingredient/Image Issues

### 5.1 Blank Ingredient Names

**Symptoms**:
- Ingredient list shows blank labels or just amounts without names
- Recipe displays "ingredient" as a fallback name

**Investigation Steps**:

1. **Check telemetry logs**:
   - Open Diagnostics screen → "Recipe Validation Issues" section
   - Look for `ingredient_auto_filled` events
   - Note the recipe ID and timestamp

2. **Examine debug payloads** (if available):
   ```bash
   # Check temp directory for debug files
   ls temp/debug-recipes.*.json
   cat temp/debug-recipes.2025-10-19_*.json
   ```
   - Verify Gemini response includes `name` field in ingredients
   - Check for legacy `item` field usage

3. **Validate ingredient structure**:
   ```sql
   -- Query a problematic recipe
   SELECT id, title, ingredients
   FROM recipes
   WHERE id = '<recipe-id>';
   ```
   - Ensure ingredients have `{name, amount, unit}` structure
   - Look for null/empty `name` fields

**Common Fixes**:

- **Legacy data**: Ingredients using old `{item}` format need migration
  - Run ingredient normalization script (if available)
  - Or manually update: `UPDATE recipes SET ingredients = ...`

- **Empty names**: Validation auto-fills with "ingredient" fallback
  - Check Gemini prompt quality
  - Verify API response parsing logic in `services/recipeGeneration.ts`

- **UI rendering bug**: Ensure all components use `formatIngredientDisplay` helper
  - Search codebase for direct `ingredient.item` access
  - Replace with `formatIngredientDisplay(ingredient)`

### 5.2 Missing Recipe Images

**Symptoms**:
- Recipe displays placeholder instead of generated image
- "Image generation was temporarily unavailable" message
- Image retry button appears but fails

**Investigation Steps**:

1. **Check image generation quota** (API-level):
   - Open Diagnostics screen → "Gemini Quota State" section
   - Check if image generation is auto-disabled
   - Note `nextRetryTime` and failure count

2. **Check billing quota** (user-level):
   - Open Diagnostics screen → "Usage & Billing" section
   - Verify user hasn't exceeded monthly image quota
   - Check entitlement tier limits

3. **Check telemetry events**:
   ```javascript
   // Look for these events in console/Sentry
   - image_generation_skipped (reason: quota|api-error|unknown)
   - recipe_image_retry_clicked
   - recipe_image_retry_failed
   ```

4. **Verify image URL in database**:
   ```sql
   SELECT id, title, image_url
   FROM recipes
   WHERE id = '<recipe-id>';
   ```
   - `NULL`: Image generation failed or skipped
   - Data URI (`data:image/...`): Inline base64 (valid)
   - HTTP URL: External link (validate accessibility)

**Common Fixes**:

- **Quota cooldown active**:
  - Wait for `nextRetryTime` to expire (typically 15-60 minutes)
  - Or use Force Enable button in Diagnostics (dev only)
  
- **Billing quota exceeded**:
  - User needs to upgrade plan or wait for monthly reset
  - Check `entitlements` table for tier limits

- **API errors (503, 429)**:
  - Gemini service overload - retry after delay
  - Check `gemini_request_error` events for error type
  - Verify API key is valid and has quota

- **Persistent failures**:
  - Regenerate image manually via retry button
  - Check Art Director AI prompt quality
  - Verify image model (gemini-2.0-flash-exp-image) is available

**Retry Flow**:
1. User clicks "Retry Now" button on recipe with missing image
2. System checks API quota state and billing limits
3. If allowed, calls `regenerateRecipeImage` service
4. On success, updates `recipes.image_url` in database
5. Logs telemetry: `recipe_image_retry_success` or `recipe_image_retry_failed`

### 5.3 Validation Warnings in UI

**Symptoms**:
- "Recipe Data Issue" alert when viewing recipes
- Diagnostics screen shows validation issues

**Investigation Steps**:

1. **Review validation issues**:
   - Open Diagnostics screen → "Recipe Validation Issues" section
   - Check `reasonCode`: `empty_title`, `invalid_ingredients`, `invalid_steps`, etc.
   - Note which recipes trigger warnings

2. **Inspect recipe data**:
   ```sql
   SELECT * FROM recipes WHERE id = '<recipe-id>';
   ```
   - Verify required fields: `title`, `prompt`, `ingredients`, `steps`
   - Check for null/empty arrays or missing metadata

3. **Test validation locally**:
   ```typescript
   import { validateRecipe } from '@utils/validation';
   const result = validateRecipe(suspectRecipe);
   console.log(result.valid, result.reasonCode, result.errors);
   ```

**Common Fixes**:

- **Empty title/prompt**: Re-save recipe with proper metadata
- **Invalid ingredients**: Run ingredient normalization (Phase 5.1)
- **Invalid steps**: Ensure steps array is not null and contains strings
- **Null imageUrl**: This is acceptable when image generation is skipped (validation allows it)

## Related Documentation

- `docs/runbooks/env-verification.md` - Environment setup
- `supabase/migrations/` - All schema migrations
- `temp/schema-health-bug-fixes-implementation.2025-10-19.md` - Implementation details

## Migration Version Requirements

| Feature | Required Migration |
|---------|-------------------|
| Recipe metadata fields | 014 |
| Recipe captions | 015 |
| Billing quota checks | 020, 021 |
| Social features | 003, 006, 008, 012 |
| Performance indexes | 20250117000002 |

## Notes

- Migration 021 requires migration 020 to be applied first (creates billing tables)
- Always run `pg_notify('pgrst','reload schema')` after applying migrations
- Fail-safes are temporary - proper fix is to apply migrations
- Diagnostics screen provides real-time schema health checks

