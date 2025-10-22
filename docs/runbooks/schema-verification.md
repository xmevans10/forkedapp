# Schema Verification Runbook

## Overview

This runbook covers how to verify and fix database schema issues related to missing recipe metadata columns.

## Required Columns

The recipes table requires the following metadata columns from migrations 014 and 015:

- `meal_type` (TEXT) - Meal category (breakfast, lunch, dinner, snack, or custom)
- `spice_level` (TEXT) - Spice/heat level (mild, medium, hot, or custom)
- `course_type` (TEXT) - Course category (appetizer, main, dessert, side, or custom)
- `custom_tags` (TEXT[]) - User-defined tags array
- `caption` (TEXT) - Short user-authored caption for the recipe

## How to Verify Schema

### Option 1: Via Diagnostics Screen (Recommended)

1. Open the app and navigate to Settings → Diagnostics
2. Check the "Environment Health" section
3. Look for "Schema Health" status and detailed column verification
4. Each required column will show a checkmark (✓) or X (✗)
5. Missing columns will be listed at the bottom

### Option 2: Via Supabase SQL Editor

1. Log in to [Supabase Dashboard](https://supabase.com/dashboard)
2. Select project `xfredxwoohlabzvopfkw`
3. Navigate to SQL Editor
4. Run the following query:

```sql
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public' 
  AND table_name = 'recipes'
  AND column_name IN ('meal_type', 'spice_level', 'course_type', 'custom_tags', 'caption')
ORDER BY column_name;
```

5. Verify all 5 columns are present

## How to Fix Missing Columns

If columns are missing, you need to apply the migrations:

### Apply Migration 014 (Metadata Fields)

```sql
-- Migration: 014_add_recipe_metadata_fields.sql

-- Add new metadata columns
ALTER TABLE public.recipes
  ADD COLUMN IF NOT EXISTS meal_type TEXT,
  ADD COLUMN IF NOT EXISTS spice_level TEXT,
  ADD COLUMN IF NOT EXISTS course_type TEXT,
  ADD COLUMN IF NOT EXISTS custom_tags TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Create indexes for search/filter performance
CREATE INDEX IF NOT EXISTS recipes_meal_type_idx ON public.recipes(meal_type);
CREATE INDEX IF NOT EXISTS recipes_spice_level_idx ON public.recipes(spice_level);
CREATE INDEX IF NOT EXISTS recipes_course_type_idx ON public.recipes(course_type);
CREATE INDEX IF NOT EXISTS recipes_custom_tags_idx ON public.recipes USING GIN(custom_tags);

-- Add comments to document new fields
COMMENT ON COLUMN public.recipes.meal_type IS 'Meal category (breakfast, lunch, dinner, snack, or custom value)';
COMMENT ON COLUMN public.recipes.spice_level IS 'Spice/heat level (mild, medium, hot, or custom value)';
COMMENT ON COLUMN public.recipes.course_type IS 'Course category (appetizer, main, dessert, side, or custom value)';
COMMENT ON COLUMN public.recipes.custom_tags IS 'User-defined tags beyond dietary restrictions (max 10 tags, 50 chars each)';
```

### Apply Migration 015 (Caption Field)

```sql
-- Migration: 015_add_recipe_caption.sql

-- Add caption column (nullable for backward compatibility)
ALTER TABLE recipes ADD COLUMN IF NOT EXISTS caption TEXT;

-- Add GIN index for full-text search on captions
CREATE INDEX IF NOT EXISTS idx_recipes_caption 
ON recipes USING gin(to_tsvector('english', caption));

-- Add comment for documentation
COMMENT ON COLUMN recipes.caption IS 'Short user-authored caption for the recipe (max 200 chars)';
```

### Steps to Apply via Supabase Dashboard

1. Open Supabase Dashboard → SQL Editor
2. Create a new query
3. Copy the migration SQL above (both 014 and 015)
4. Execute the query
5. Verify success (should see "Success. No rows returned")
6. Reload schema cache:

```sql
SELECT pg_notify('pgrst', 'reload schema');
```

7. Restart the app to verify

## Post-Migration Verification

After applying migrations:

1. Re-run schema verification in Diagnostics screen
2. All columns should show ✓ (checkmark)
3. "Schema Health" should show "✓ OK"
4. Test recipe creation:
   - Try creating a recipe via AI
   - Try creating a recipe manually
   - Verify recipes display correctly in feed

## Troubleshooting

### "Permission Denied" Error

- Ensure you're logged into Supabase as project owner or have `ALTER TABLE` permissions
- Use the Supabase Dashboard SQL Editor (authenticated as postgres role)

### Migration Applied But Still Shows Missing

1. Clear Metro cache: `rm -rf node_modules/.cache/metro && npx expo start --clear`
2. Force-restart the app
3. Check that you're connected to the correct Supabase project (`xfredxwoohlabzvopfkw`)

### getUserRecipes/getDraftRecipes Still Failing

1. Verify error code is `42703` (column missing)
2. Check error message for specific column name
3. Re-run verification query in Supabase SQL Editor
4. Ensure schema cache was reloaded (`pg_notify`)

## Related Files

- `supabase/migrations/014_add_recipe_metadata_fields.sql`
- `supabase/migrations/015_add_recipe_caption.sql`
- `services/supabase.ts` - Schema validation logic
- `app/diagnostics.tsx` - Schema verification UI

## Related Runbooks

- [Environment Verification](./env-verification.md)
- [Metro Cache Clearing](./metro-cache.md)

