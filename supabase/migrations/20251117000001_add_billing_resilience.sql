-- Add billing resilience fields for quota enforcement and billing status tracking
-- This migration adds billing_status to user_entitlements and source tracking to usage_logs

-- Add billing_status column to user_entitlements
ALTER TABLE public.user_entitlements
ADD COLUMN IF NOT EXISTS billing_status TEXT DEFAULT NULL
CHECK (billing_status IN ('active', 'pending', 'delinquent', NULL));

-- Add source column to usage_logs to track where logs originate (edge vs client)
ALTER TABLE public.usage_logs
ADD COLUMN IF NOT EXISTS source TEXT DEFAULT NULL
CHECK (source IN ('edge', 'client', NULL));

-- Add index on billing_status for efficient queries in RPC functions
CREATE INDEX IF NOT EXISTS idx_user_entitlements_billing_status
ON public.user_entitlements(billing_status);

-- Update existing records to have active billing status for current subscriptions
UPDATE public.user_entitlements
SET billing_status = 'active'
WHERE billing_status IS NULL
  AND subscription_status IN ('active', 'trialing');

-- Set delinquent status for past_due subscriptions
UPDATE public.user_entitlements
SET billing_status = 'delinquent'
WHERE billing_status IS NULL
  AND subscription_status = 'past_due';

-- Set pending status for other subscription states
UPDATE public.user_entitlements
SET billing_status = 'pending'
WHERE billing_status IS NULL
  AND subscription_status NOT IN ('active', 'trialing', 'past_due')
  AND subscription_status IS NOT NULL;

-- Free tier users without subscriptions should remain NULL (not delinquent)
