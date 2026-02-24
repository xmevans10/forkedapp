-- Harden push notification-related policies if tables exist
-- 2026-02-07

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'device_tokens'
  ) THEN
    -- Restrict system token reads to service role only
    ALTER POLICY "System can read device tokens for notifications"
      ON public.device_tokens
      TO service_role
      USING ((auth.jwt() ->> 'role'::text) = 'service_role'::text);
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'analytics_events'
  ) THEN
    -- Restrict analytics inserts to service role only
    ALTER POLICY "System can create analytics events"
      ON public.analytics_events
      TO service_role
      WITH CHECK ((auth.jwt() ->> 'role'::text) = 'service_role'::text);
  END IF;
END $$;
