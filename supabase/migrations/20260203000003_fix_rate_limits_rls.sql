-- Fix rate_limits RLS: Restrict to service role only
-- SECURITY FIX: Users were able to manage their own rate limits,
-- allowing them to bypass throttling controls.

-- Drop the permissive user policy if it exists
DROP POLICY IF EXISTS "Users can manage own rate limits" ON public.rate_limits;

-- Ensure service role only policy exists (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'rate_limits' 
    AND policyname = 'Service role manages rate limits'
  ) THEN
    CREATE POLICY "Service role manages rate limits"
      ON public.rate_limits
      FOR ALL
      USING (auth.jwt()->>'role' = 'service_role');
  END IF;
END $$;

-- Add comment explaining the security model
COMMENT ON TABLE public.rate_limits IS 
  'Rate limiting table. Only service role (Edge Functions) can manage rate limits. Users cannot modify rate limit data.';
