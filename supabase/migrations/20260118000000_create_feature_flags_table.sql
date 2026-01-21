-- Create feature_flags table
CREATE TABLE IF NOT EXISTS public.feature_flags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Add RLS
ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read flags
CREATE POLICY "Allow all users to read feature flags"
ON public.feature_flags FOR SELECT
TO authenticated
USING (true);

-- Only allow service role (admins via dashboard) to manage flags
CREATE POLICY "Only service role can manage feature flags"
ON public.feature_flags
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- Enable realtime
-- Check if publication exists before adding
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.feature_flags;
    END IF;
END $$;

-- Insert some initial flags based on current config
INSERT INTO public.feature_flags (name, is_enabled, description)
VALUES 
    ('ENABLE_ANALYTICS', false, 'Enable analytics tracking'),
    ('ENABLE_PUSH_NOTIFICATIONS', false, 'Enable push notifications'),
    ('ENABLE_BIOMETRIC_AUTH', true, 'Enable biometric authentication'),
    ('VISUAL_EXTRACTION_V2', true, 'Use new generation pipeline'),
    ('USE_JOB_BASED_GENERATION', true, 'Use resilient job queue for generation')
ON CONFLICT (name) DO NOTHING;
