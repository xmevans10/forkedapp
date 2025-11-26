-- Add explicit service_role RLS policy for bot_generation_log table
-- This ensures service role can insert log entries even when RLS is enabled

-- Service role can manage all bot generation logs (for Edge Functions)
CREATE POLICY "Service role full access to bot_generation_log"
  ON public.bot_generation_log
  FOR ALL
  USING (auth.jwt()->>'role' = 'service_role');






