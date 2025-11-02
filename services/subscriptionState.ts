/**
 * Subscription State Management
 * Handles syncing subscription status between Supabase and client state
 */

import { supabase } from './supabase';
import { useAuthStore } from '@stores/authStore';
import { logTelemetry } from '@utils/telemetry';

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

/**
 * Fetch current subscription status from Supabase
 */
export async function getSubscriptionStatus(userId: string): Promise<{
  isPro: boolean;
  expiryDate?: Date;
  subscription?: SubscriptionRecord;
}> {
  try {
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

    return {
      isPro,
      expiryDate,
      subscription: data,
    };
  } catch (error) {
    console.error('[SubscriptionState] Unexpected error fetching subscription:', error);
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
    const { isPro, expiryDate } = await getSubscriptionStatus(userId);

    // Update auth store
    await useAuthStore.getState().updateSubscriptionStatus(isPro, expiryDate);

    logTelemetry('subscription_synced', {
      user_id: userId,
      isPro,
      expiry: expiryDate?.toISOString(),
    });
  } catch (error) {
    console.error('[SubscriptionState] Error syncing subscription status:', error);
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
  daysUntilExpiry?: number;
}> {
  const { isPro, expiryDate, subscription } = await getSubscriptionStatus(userId);

  const daysUntilExpiry = expiryDate
    ? Math.ceil((expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : undefined;

  return {
    subscription,
    isPro,
    daysUntilExpiry,
  };
}
