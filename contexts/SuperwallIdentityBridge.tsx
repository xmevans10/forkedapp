import { useEffect, useRef } from 'react';
import { useSuperwall } from 'expo-superwall';
import { useAuthStore } from '@stores/authStore';
import { syncSubscriptionStatus } from '@services/subscriptionState';
import { unlockPremiumQuota, revertToFreeQuota } from '@services/userQuota';
import { logTelemetry } from '@utils/telemetry';

/**
 * SuperwallIdentityBridge Component
 * Syncs authentication state with Superwall identity and subscription status
 * Should be placed inside SuperwallProvider
 * 
 * Note: This component will fail gracefully if the native module is not available.
 * The error will be caught by SafeSuperwallProvider's error boundary.
 */
export function SuperwallIdentityBridge() {
  const { identify, reset, subscriptionStatus } = useSuperwall(state => ({
    identify: state.identify,
    reset: state.reset,
    subscriptionStatus: state.subscriptionStatus,
  }));
  const { user, isAuthenticated } = useAuthStore();

  // Track last subscription state we applied to Supabase/app state
  const lastAppliedStatusRef = useRef<string | null>(null);

  // Identify user with Superwall after login
  useEffect(() => {
    if (isAuthenticated && user?.id) {
      identify(user.id);
      logTelemetry('superwall_user_identified', { user_id: user.id });
    }
  }, [isAuthenticated, user?.id, identify]);

  // Reset Superwall identity on logout
  useEffect(() => {
    if (!isAuthenticated && user === null) {
      reset();
      logTelemetry('superwall_user_reset');
    }
  }, [isAuthenticated, user, reset]);

  // Apply Superwall subscription state to client + Supabase entitlements
  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      return;
    }

    const status = subscriptionStatus?.status;
    if (!status || status === 'UNKNOWN') {
      return;
    }

    // Avoid re-applying the exact same state
    if (lastAppliedStatusRef.current === status) {
      return;
    }

    const grantPro = status === 'ACTIVE' && Array.isArray(subscriptionStatus?.entitlements)
      ? subscriptionStatus.entitlements.some(entitlement => entitlement.id === 'pro')
      : false;

    const applyStatus = async () => {
      try {
        await useAuthStore.getState().updateSubscriptionStatus(grantPro, undefined, false);

        if (grantPro) {
          await unlockPremiumQuota(user.id);
        } else if (status === 'INACTIVE') {
          await revertToFreeQuota(user.id);
        }

        await syncSubscriptionStatus(user.id);
        lastAppliedStatusRef.current = status;

        logTelemetry('superwall_subscription_status_applied', {
          user_id: user.id,
          status,
          grant_pro: grantPro,
        });
      } catch (error) {
        console.error('[SuperwallIdentityBridge] Failed to apply subscription status:', error);
        logTelemetry('superwall_subscription_status_error', {
          user_id: user.id,
          status,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    };

    applyStatus();
  }, [subscriptionStatus, isAuthenticated, user?.id]);

  return null;
}
