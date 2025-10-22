-- Add flexible metadata fields to recipes table
-- Enables custom cuisine, meal types, spice levels, course types, and user-defined tags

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

