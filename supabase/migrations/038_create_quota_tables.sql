/**
 * Create Authoritative Quota & Rate Limiting Tables
 * 
 * These tables implement the source-of-truth quota system:
 * - features: Catalog of billable features
 * - usage_counters: Rolling window usage tracking (daily)
 * - rate_limits: Per-minute rate limiting
 * - receipts: Signed receipts for transactions (optional, for future verification)
 * 
 * RLS is configured so users can only read their own data.
 * Server-side quota checks are authoritative and cannot be bypassed by client.
 */

-- Feature catalog
CREATE TABLE IF NOT EXISTS public.features (
  id TEXT PRIMARY KEY,
  daily_limit INT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Seed default features
INSERT INTO public.features (id, daily_limit, description)
VALUES 
  ('text_generate', 100, 'Text recipe generation'),
  ('image_generate', 50, 'Image generation')
ON CONFLICT (id) DO NOTHING;

-- Usage counters - rolling window per (user, feature, day)
CREATE TABLE IF NOT EXISTS public.usage_counters (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  feature_id TEXT NOT NULL REFERENCES public.features(id) ON DELETE CASCADE,
  day DATE NOT NULL DEFAULT CURRENT_DATE,
  used INT NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, feature_id, day)
);

-- Rate limits - per-minute rate limiting
CREATE TABLE IF NOT EXISTS public.rate_limits (
  scope TEXT NOT NULL,                    -- e.g., 'user:UUID:window' or 'ip:addr:window'
  window INT NOT NULL,                    -- Unix timestamp / 60000 (1-minute bucket)
  count INT NOT NULL DEFAULT 0,
  PRIMARY KEY (scope, window)
);

-- Receipts - signed server-issued receipts for transactions
CREATE TABLE IF NOT EXISTS public.receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,                 -- 'stripe' | 'superwall'
  payload JSONB NOT NULL,                 -- Transaction details
  signature TEXT NOT NULL,                -- HMAC signature from server secret
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Create indexes
CREATE INDEX IF NOT EXISTS usage_counters_user_date_idx ON public.usage_counters(user_id, day);
CREATE INDEX IF NOT EXISTS usage_counters_feature_idx ON public.usage_counters(feature_id);
CREATE INDEX IF NOT EXISTS rate_limits_scope_idx ON public.rate_limits(scope);
CREATE INDEX IF NOT EXISTS rate_limits_window_idx ON public.rate_limits(window);
CREATE INDEX IF NOT EXISTS receipts_user_idx ON public.receipts(user_id);
CREATE INDEX IF NOT EXISTS receipts_created_idx ON public.receipts(created_at DESC);

-- Enable RLS
ALTER TABLE public.usage_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;

-- RLS Policies for usage_counters
CREATE POLICY "Users can view own usage"
  ON public.usage_counters
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Service role manages usage"
  ON public.usage_counters
  FOR ALL
  USING (auth.jwt()->>'role' = 'service_role');

-- RLS Policies for receipts
CREATE POLICY "Users can view own receipts"
  ON public.receipts
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Service role manages receipts"
  ON public.receipts
  FOR ALL
  USING (auth.jwt()->>'role' = 'service_role');

-- rate_limits: Service role only (rate limiting is server-side logic)
CREATE POLICY "Service role manages rate limits"
  ON public.rate_limits
  FOR ALL
  USING (auth.jwt()->>'role' = 'service_role');

-- Clean up old rate limit entries (older than 1 hour)
-- This is a maintenance function called periodically
CREATE OR REPLACE FUNCTION public.cleanup_rate_limits()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_now INT;
BEGIN
  v_now := (EXTRACT(EPOCH FROM NOW()) / 60)::INT;
  DELETE FROM public.rate_limits WHERE window < (v_now - 60);
END;
$$;

-- Clean up old usage counters (older than 90 days)
CREATE OR REPLACE FUNCTION public.cleanup_usage_counters()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  DELETE FROM public.usage_counters
  WHERE day < CURRENT_DATE - INTERVAL '90 days';
END;
$$;


