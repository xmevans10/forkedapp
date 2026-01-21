-- Drop feature_flags table (migrated to PostHog)
-- This migration removes the Supabase-based feature flags table
-- as we've migrated to PostHog for feature flag management.

-- Remove from realtime publication if it exists
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        ALTER PUBLICATION supabase_realtime DROP TABLE IF EXISTS public.feature_flags;
    END IF;
END $$;

-- Drop policies
DROP POLICY IF EXISTS "Allow all users to read feature flags" ON public.feature_flags;
DROP POLICY IF EXISTS "Only service role can manage feature flags" ON public.feature_flags;

-- Drop the table
DROP TABLE IF EXISTS public.feature_flags;
