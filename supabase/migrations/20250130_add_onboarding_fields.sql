-- Add onboarding fields to users table
-- This migration adds support for tracking onboarding completion and user preferences

-- Add has_completed_onboarding column
ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS has_completed_onboarding BOOLEAN DEFAULT false NOT NULL;

-- Add dietary_preferences column (jsonb array)
ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS dietary_preferences JSONB DEFAULT '[]'::jsonb NOT NULL;

-- Add interests column (text array)
ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS interests TEXT[] DEFAULT '{}'::text[] NOT NULL;

-- Create index for onboarding query performance
CREATE INDEX IF NOT EXISTS users_onboarding_idx ON public.users(has_completed_onboarding) WHERE has_completed_onboarding = false;

-- Add comments for documentation
COMMENT ON COLUMN public.users.has_completed_onboarding IS 'Whether the user has completed the onboarding flow';
COMMENT ON COLUMN public.users.dietary_preferences IS 'User dietary preferences stored as JSONB array';
COMMENT ON COLUMN public.users.interests IS 'User culinary interests stored as text array';

-- Update the handle_new_user trigger to set has_completed_onboarding to false
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, username, display_name, has_completed_onboarding)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', 'user_' || substr(NEW.id::text, 1, 8)),
    COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.email),
    false
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;








