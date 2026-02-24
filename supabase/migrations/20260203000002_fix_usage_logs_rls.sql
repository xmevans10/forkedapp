-- Fix usage_logs RLS: Remove user INSERT policy
-- CRITICAL SECURITY FIX: Users were able to INSERT their own usage logs,
-- allowing them to manipulate usage tracking and bypass quota limits.

-- Drop the permissive user INSERT policy
DROP POLICY IF EXISTS "Users can insert own usage" ON public.usage_logs;

-- Verify: Only service role can INSERT usage logs now
-- The existing policies are:
-- 1. "Users can view own usage" - SELECT only
-- 2. "Service role full access to usage" - ALL operations (including INSERT)

-- Add comment explaining the security model
COMMENT ON TABLE public.usage_logs IS 
  'Usage logs for telemetry and cost tracking. Only service role (Edge Functions) can INSERT. Users can only SELECT their own logs.';
