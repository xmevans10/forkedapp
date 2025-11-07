import { useEffect } from 'react';
import { useSuperwall } from 'expo-superwall';
import { useAuthStore } from '@stores/authStore';
import { syncSubscriptionStatus } from '@services/subscriptionState';
import { logTelemetry } from '@utils/telemetry';

/**
 * SuperwallIdentityBridge Component
 * Syncs authentication state with Superwall identity and subscription status
 * Should be placed inside SuperwallProvider
 */
export function SuperwallIdentityBridge() {
  const { identify, reset } = useSuperwall();
  const { user, isAuthenticated, isPro } = useAuthStore();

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

  // Sync subscription status when isPro changes
  useEffect(() => {
    if (isAuthenticated && user?.id) {
      syncSubscriptionStatus(user.id).catch(error => {
        console.error('[SuperwallIdentityBridge] Error syncing subscription status:', error);
      });
    }
  }, [isPro, isAuthenticated, user?.id]);

  return null;
}



