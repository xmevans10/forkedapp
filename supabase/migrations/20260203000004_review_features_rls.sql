-- Review features table RLS
-- The features table is a configuration table that may be intentionally public.
-- This migration enables RLS with a read-only policy for authenticated users,
-- but allows service role full access for configuration updates.

-- Enable RLS on features table (idempotent)
ALTER TABLE public.features ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any
DROP POLICY IF EXISTS "Allow authenticated read feature flags" ON public.features;
DROP POLICY IF EXISTS "Only service role can manage feature flags" ON public.features;

-- Allow authenticated users to read features (for client-side feature flag checks)
CREATE POLICY "Allow authenticated read features"
  ON public.features
  FOR SELECT
  TO authenticated
  USING (true);

-- Only service role can manage features (for configuration updates)
CREATE POLICY "Only service role can manage features"
  ON public.features
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Add comment explaining the security model
COMMENT ON TABLE public.features IS 
  'Feature catalog for quota configuration. Authenticated users can read (for feature flag checks). Only service role can modify.';
