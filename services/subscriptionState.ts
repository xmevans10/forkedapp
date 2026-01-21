/**
 * Subscription State Management
 * Handles syncing subscription status between Supabase and client state
 */

import { supabase } from './supabase';
import { useAuthStore } from '@stores/authStore';
import { logTelemetry } from '@utils/telemetry';
import { captureException } from '@services/sentry';

export interface SubscriptionRecord {
  id: string;
  user_id: string;
  platform: 'ios' | 'android';
  product_id: string;
  status: 'active' | 'expired' | 'cancelled' | 'trial';
  renewed_at?: string;
  expires_at?: string;
  created_at: string;
  updated_at: string;
}

export interface UserEntitlementRecord {
  tier: string;
  billing_status: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  subscription_status: string | null;
  subscription_id?: string | null;
}

export async function getUserEntitlement(userId: string): Promise<UserEntitlementRecord | null> {
  try {
    const { data, error } = await supabase
      .from('user_entitlements')
      .select(
        'tier, billing_status, current_period_end, cancel_at_period_end, subscription_status, subscription_id'
      )
      .eq('user_id', userId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }

      console.error('[SubscriptionState] Error fetching user entitlement:', error);
      logTelemetry('user_entitlement_fetch_error', {
        user_id: userId,
        error: error.message,
        code: error.code,
      });
      return null;
    }

    return data;
  } catch (error) {
    console.error('[SubscriptionState] Unexpected error fetching user entitlement:', error);
    logTelemetry('user_entitlement_fetch_unexpected_error', {
      user_id: userId,
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

/**
 * Fetch current subscription status from Supabase
 * Checks user_entitlements table for subscription status including trial status
 */
export async function getSubscriptionStatus(userId: string): Promise<{
  isPro: boolean;
  isTrial?: boolean;
  expiryDate?: Date;
  subscription?: SubscriptionRecord;
}> {
  try {
    // First check user_entitlements for subscription status (includes trial status)
    const { data: entitlement, error: entitlementError } = await supabase
      .from('user_entitlements')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (!entitlementError && entitlement) {
      const subscriptionStatus = entitlement.subscription_status;
      const isTrialing = subscriptionStatus === 'trialing';
      const isActive = subscriptionStatus === 'active';
      
      // Treat trial and active status as Pro access
      const isPro = isTrialing || isActive;
      
      if (isPro) {
        const expiryDate = entitlement.current_period_end
          ? new Date(entitlement.current_period_end)
          : undefined;

        return {
          isPro: true,
          isTrial: isTrialing,
          expiryDate,
          subscription: entitlement.subscription_id ? {
            id: entitlement.subscription_id,
            user_id: userId,
            platform: 'ios' as const,
            product_id: entitlement.tier,
            status: isTrialing ? 'trial' : 'active',
            expires_at: entitlement.current_period_end || undefined,
            created_at: entitlement.created_at,
            updated_at: entitlement.updated_at,
          } : undefined,
        };
      }
    }

    // Fallback: Check subscriptions table for legacy support
    const { data, error } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'active')
      .order('expires_at', { ascending: false })
      .limit(1)
      .single();

    if (error) {
      // PGRST116 = no rows returned (user has no subscription - this is normal)
      if (error.code === 'PGRST116') {
        return { isPro: false };
      }
      
      // 42P01 = table doesn't exist (migration not applied yet)
      // PGRST202 = resource not found (table or function doesn't exist)
      if (error.code === '42P01' || error.code === 'PGRST202') {
        console.warn('[SubscriptionState] Subscriptions table not found. Migration may not be applied.');
        logTelemetry('subscription_table_missing', {
          user_id: userId,
          code: error.code,
        });
        return { isPro: false };
      }
      
      // Other errors
      console.error('[SubscriptionState] Error fetching subscription:', error);
      logTelemetry('subscription_fetch_error', {
        user_id: userId,
        error: error.message,
        code: error.code,
      });
      return { isPro: false };
    }

    if (!data) {
      return { isPro: false };
    }

    const expiryDate = data.expires_at ? new Date(data.expires_at) : undefined;
    const isPro = expiryDate ? expiryDate > new Date() : false;
    const isTrial = data.status === 'trial';

    return {
      isPro,
      isTrial,
      expiryDate,
      subscription: data,
    };
  } catch (error) {
    console.error('[SubscriptionState] Unexpected error fetching subscription:', error);
    
    // Report to Sentry with context
    if (error instanceof Error) {
      captureException(error, {
        subscriptionFetch: true,
        userId,
        operation: 'getSubscriptionStatus',
      });
    }
    
    logTelemetry('subscription_fetch_unexpected_error', {
      user_id: userId,
      error: error instanceof Error ? error.message : String(error),
    });
    return { isPro: false };
  }
}

/**
 * Sync subscription status from Supabase to client state
 * Called on app initialization and after webhook events
 */
export async function syncSubscriptionStatus(userId: string): Promise<void> {
  try {
    const { isPro, isTrial, expiryDate } = await getSubscriptionStatus(userId);

    // Check current state to avoid redundant updates
    const currentState = useAuthStore.getState();
    const hasChanges =
      currentState.isPro !== isPro ||
      currentState.isTrial !== isTrial ||
      currentState.subscriptionExpiry?.getTime() !== expiryDate?.getTime();

    if (hasChanges) {
      // Update auth store with trial status
      await useAuthStore.getState().updateSubscriptionStatus(isPro, expiryDate, isTrial);

      logTelemetry('subscription_synced', {
        user_id: userId,
        isPro,
        isTrial,
        expiry: expiryDate?.toISOString(),
      });
    }
  } catch (error) {
    console.error('[SubscriptionState] Error syncing subscription status:', error);
    
    // Report to Sentry with context
    if (error instanceof Error) {
      captureException(error, {
        subscriptionSync: true,
        userId,
        operation: 'syncSubscriptionStatus',
      });
    }
    
    logTelemetry('subscription_sync_error', {
      user_id: userId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

/**
 * Handle subscription webhook updates
 * Called by Supabase Edge Functions when subscription status changes
 */
export async function handleSubscriptionWebhook(
  userId: string,
  subscriptionData: Partial<SubscriptionRecord>
): Promise<void> {
  try {
    logTelemetry('subscription_webhook_received', {
      user_id: userId,
      status: subscriptionData.status,
      product_id: subscriptionData.product_id,
      expires_at: subscriptionData.expires_at,
    });

    // Sync the updated status
    await syncSubscriptionStatus(userId);

    logTelemetry('subscription_webhook_processed', {
      user_id: userId,
    });
  } catch (error) {
    console.error('[SubscriptionState] Error handling subscription webhook:', error);
    logTelemetry('subscription_webhook_error', {
      user_id: userId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

/**
 * Check if user has active Pro subscription
 */
export async function isUserPro(userId: string): Promise<boolean> {
  const { isPro } = await getSubscriptionStatus(userId);
  return isPro;
}

/**
 * Get subscription details for diagnostics
 */
export async function getSubscriptionDetails(userId: string): Promise<{
  subscription?: SubscriptionRecord;
  isPro: boolean;
  isTrial?: boolean;
  daysUntilExpiry?: number;
}> {
  const { isPro, isTrial, expiryDate, subscription } = await getSubscriptionStatus(userId);

  const daysUntilExpiry = expiryDate
    ? Math.ceil((expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : undefined;

  return {
    subscription,
    isPro,
    isTrial,
    daysUntilExpiry,
  };
}
