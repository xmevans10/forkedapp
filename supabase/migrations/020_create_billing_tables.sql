-- Create billing and usage tracking tables for monetization
-- Supports tiered subscriptions (free, plus, pro) with usage limits

-- User entitlements (subscription tier and limits)
CREATE TABLE IF NOT EXISTS public.user_entitlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE UNIQUE,
  tier TEXT NOT NULL DEFAULT 'free', -- 'free', 'plus', 'pro'
  recipes_quota INT NOT NULL DEFAULT 10,
  images_quota INT NOT NULL DEFAULT 3,
  unlimited_images BOOLEAN NOT NULL DEFAULT false,
  subscription_id TEXT, -- Stripe subscription ID
  subscription_status TEXT, -- 'active', 'past_due', 'canceled', 'trialing'
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  cancel_at_period_end BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Usage logs for telemetry and cost tracking
CREATE TABLE IF NOT EXISTS public.usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL, -- 'recipe_generated', 'image_generated'
  model_name TEXT,
  input_tokens INT,
  output_tokens INT,
  cost_usd DECIMAL(10, 6), -- estimated cost
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Subscription history for auditing
CREATE TABLE IF NOT EXISTS public.subscription_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  tier TEXT NOT NULL,
  event TEXT NOT NULL, -- 'subscribed', 'upgraded', 'downgraded', 'canceled', 'renewed'
  stripe_event_id TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS user_entitlements_user_id_idx ON public.user_entitlements(user_id);
CREATE INDEX IF NOT EXISTS user_entitlements_tier_idx ON public.user_entitlements(tier);
CREATE INDEX IF NOT EXISTS usage_logs_user_id_idx ON public.usage_logs(user_id);
CREATE INDEX IF NOT EXISTS usage_logs_created_at_idx ON public.usage_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS usage_logs_event_type_idx ON public.usage_logs(event_type);
CREATE INDEX IF NOT EXISTS subscription_history_user_id_idx ON public.subscription_history(user_id);
CREATE INDEX IF NOT EXISTS subscription_history_created_at_idx ON public.subscription_history(created_at DESC);

-- Enable Row Level Security
ALTER TABLE public.user_entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_history ENABLE ROW LEVEL SECURITY;

-- RLS Policies for user_entitlements
-- Users can read their own entitlements
CREATE POLICY "Users can view own entitlements"
  ON public.user_entitlements
  FOR SELECT
  USING (auth.uid() = user_id);

-- Service role can manage all entitlements (for webhooks)
CREATE POLICY "Service role full access to entitlements"
  ON public.user_entitlements
  FOR ALL
  USING (auth.jwt()->>'role' = 'service_role');

-- RLS Policies for usage_logs
-- Users can read their own usage logs
CREATE POLICY "Users can view own usage"
  ON public.usage_logs
  FOR SELECT
  USING (auth.uid() = user_id);

-- Authenticated users can insert their own usage logs
CREATE POLICY "Users can insert own usage"
  ON public.usage_logs
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Service role can manage all usage logs
CREATE POLICY "Service role full access to usage"
  ON public.usage_logs
  FOR ALL
  USING (auth.jwt()->>'role' = 'service_role');

-- RLS Policies for subscription_history
-- Users can read their own subscription history
CREATE POLICY "Users can view own subscription history"
  ON public.subscription_history
  FOR SELECT
  USING (auth.uid() = user_id);

-- Service role can manage all subscription history
CREATE POLICY "Service role full access to subscription history"
  ON public.subscription_history
  FOR ALL
  USING (auth.jwt()->>'role' = 'service_role');

-- Updated timestamp trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_user_entitlements_updated_at
  BEFORE UPDATE ON public.user_entitlements
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

