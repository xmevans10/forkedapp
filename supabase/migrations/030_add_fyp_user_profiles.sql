-- Add FYP personalization fields to users table
-- This migration extends the users table with signals needed for personalized feed ranking

ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS allergens TEXT[] DEFAULT '{}'::text[] NOT NULL;

ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS skill_level TEXT DEFAULT 'intermediate' NOT NULL;

ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS price_sensitivity TEXT DEFAULT 'moderate' NOT NULL;

ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS home_locale TEXT;

ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS preferred_time_of_day TEXT[] DEFAULT '{}'::text[] NOT NULL;

ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS portion_size_preference TEXT;

-- Create indexes for filtering and sorting
CREATE INDEX IF NOT EXISTS users_allergens_idx ON public.users USING GIN(allergens);
CREATE INDEX IF NOT EXISTS users_skill_level_idx ON public.users(skill_level);
CREATE INDEX IF NOT EXISTS users_price_sensitivity_idx ON public.users(price_sensitivity);
CREATE INDEX IF NOT EXISTS users_home_locale_idx ON public.users(home_locale);

-- Add comments for documentation
COMMENT ON COLUMN public.users.allergens IS 'Array of allergens the user wants to avoid (e.g., nuts, shellfish)';
COMMENT ON COLUMN public.users.skill_level IS 'User cooking skill level (beginner, intermediate, advanced)';
COMMENT ON COLUMN public.users.price_sensitivity IS 'User price sensitivity (budget, moderate, premium)';
COMMENT ON COLUMN public.users.home_locale IS 'User location for local ingredient availability and recipes';
COMMENT ON COLUMN public.users.preferred_time_of_day IS 'Array of preferred cooking times (breakfast, lunch, dinner, snack, late-night)';
COMMENT ON COLUMN public.users.portion_size_preference IS 'Typical portion size preference';




