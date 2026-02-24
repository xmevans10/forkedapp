-- Fix user_entitlements RLS: Prevent users from updating sensitive fields
-- CRITICAL SECURITY FIX: Users were able to UPDATE their own entitlements,
-- allowing tier escalation and quota manipulation.

-- 1. Create function to check if update is from service role
CREATE OR REPLACE FUNCTION public.is_service_role()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN (auth.jwt()->>'role' = 'service_role');
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- 2. Create trigger function to block client updates to sensitive fields
CREATE OR REPLACE FUNCTION public.prevent_client_entitlement_escalation()
RETURNS TRIGGER AS $$
DECLARE
  sensitive_fields_changed BOOLEAN := false;
BEGIN
  -- Skip check if this is a service role operation
  IF public.is_service_role() THEN
    RETURN NEW;
  END IF;

  -- Check if any sensitive fields were modified
  IF (
    OLD.tier IS DISTINCT FROM NEW.tier OR
    OLD.recipes_quota IS DISTINCT FROM NEW.recipes_quota OR
    OLD.images_quota IS DISTINCT FROM NEW.images_quota OR
    OLD.unlimited_images IS DISTINCT FROM NEW.unlimited_images OR
    OLD.subscription_id IS DISTINCT FROM NEW.subscription_id OR
    OLD.subscription_status IS DISTINCT FROM NEW.subscription_status OR
    OLD.billing_status IS DISTINCT FROM NEW.billing_status OR
    OLD.current_period_start IS DISTINCT FROM NEW.current_period_start OR
    OLD.current_period_end IS DISTINCT FROM NEW.current_period_end OR
    OLD.cancel_at_period_end IS DISTINCT FROM NEW.cancel_at_period_end
  ) THEN
    RAISE EXCEPTION 'Cannot update sensitive entitlement fields. Only service role can modify tier, quota, subscription, and billing fields.'
      USING ERRCODE = '42501'; -- insufficient_privilege
  END IF;

  -- Allow non-sensitive field updates (updated_at is handled by trigger)
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Drop trigger if it exists and recreate
DROP TRIGGER IF EXISTS prevent_entitlement_escalation ON public.user_entitlements;
CREATE TRIGGER prevent_entitlement_escalation
  BEFORE UPDATE ON public.user_entitlements
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_client_entitlement_escalation();

-- 4. Add explicit UPDATE policy that only allows service role
-- Note: RLS policies are permissive, so we need the trigger to enforce restrictions
-- The existing SELECT policy allows users to read their own entitlements
-- No UPDATE policy exists, which means users could UPDATE (blocked by trigger above)

-- Add comment explaining the security model
COMMENT ON TRIGGER prevent_entitlement_escalation ON public.user_entitlements IS 
  'Prevents clients from updating sensitive entitlement fields (tier, quota, subscription, billing). Only service role can modify these fields.';

COMMENT ON FUNCTION public.prevent_client_entitlement_escalation() IS 
  'Trigger function that blocks client updates to sensitive user_entitlements fields. Service role operations are allowed.';
