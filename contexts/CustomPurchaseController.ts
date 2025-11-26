/**
 * Custom Purchase Controller for Superwall
 * Handles purchases by redirecting to Stripe checkout instead of native app stores
 *
 * PAYWALL DESIGN REQUIREMENTS:
 * The Superwall dashboard needs a paywall configured for the 'upgrade_pro' placement with:
 * - Clear messaging: "You've reached your 3 free recipes this month"
 * - Pro plan pricing: $9.99/month
 * - Upgrade button that calls the purchase controller methods
 * - Success/failure messaging for the purchase flow
 */

import type { CustomPurchaseControllerContext, PurchaseResult, RestoreResult, OnPurchaseParams } from 'expo-superwall';
import { createCheckoutSession } from '@services/billing';
import { useAuthStore } from '@stores/authStore';
import { Linking, Alert } from 'react-native';
import { logTelemetry } from '@utils/telemetry';
import { log } from '@lib/logger';
import { syncSubscriptionStatus } from '@services/subscriptionState';

// Generate unique purchase ID for tracking
function generatePurchaseId(): string {
  return `PURCHASE-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

export const customPurchaseController: CustomPurchaseControllerContext = {
  async onPurchase(params: OnPurchaseParams): Promise<PurchaseResult | undefined> {
    // Log immediately when method is called (before any try/catch)
    const purchaseId = generatePurchaseId();
    const timestamp = new Date().toISOString();
    
    console.log(`[PAYWALL_DEBUG] [${purchaseId}] onPurchase called at ${timestamp}`);
    console.log(`[PAYWALL_DEBUG] [${purchaseId}] Full params object:`, JSON.stringify(params, null, 2));
    console.log(`[PAYWALL_DEBUG] [${purchaseId}] Controller instance:`, {
      hasOnPurchase: typeof customPurchaseController.onPurchase === 'function',
      hasOnPurchaseRestore: typeof customPurchaseController.onPurchaseRestore === 'function',
    });
    
    // Log auth state before checking
    const authState = useAuthStore.getState();
    console.log(`[PAYWALL_DEBUG] [${purchaseId}] Auth state:`, {
      hasUser: !!authState.user,
      userId: authState.user?.id || 'null',
      isPro: authState.isPro,
      isAuthenticated: !!authState.user,
    });

    try {
      log.info('[CustomPurchaseController] Purchase initiated', { productId: params.productId, platform: params.platform });
      console.log(`[PAYWALL_DEBUG] [${purchaseId}] Purchase initiated - productId: ${params.productId}, platform: ${params.platform}`);

      const userId = useAuthStore.getState().user?.id;
      if (!userId) {
        console.error(`[PAYWALL_DEBUG] [${purchaseId}] ❌ No authenticated user`);
        log.error('[CustomPurchaseController] No authenticated user');
        Alert.alert('Upgrade unavailable', 'Please sign in before purchasing Forked Pro.');
        return { type: 'failed', error: 'User not authenticated' };
      }
      
      console.log(`[PAYWALL_DEBUG] [${purchaseId}] ✅ User authenticated: userId=${userId}`);

      // Map product ID to our tier (for now, assume 'pro' for all products)
      const tier = 'pro';

      log.info('[CustomPurchaseController] Creating checkout session', { userId, tier, productId: params.productId });
      console.log(`[PAYWALL_DEBUG] [${purchaseId}] Creating checkout session - userId: ${userId}, tier: ${tier}, productId: ${params.productId}`);

      // Create Stripe checkout session
      console.log(`[PAYWALL_DEBUG] [${purchaseId}] Calling createCheckoutSession...`);
      const { url, error } = await createCheckoutSession(userId, tier);
      console.log(`[PAYWALL_DEBUG] [${purchaseId}] createCheckoutSession returned - hasUrl: ${!!url}, hasError: ${!!error}`);

      if (error) {
        console.error(`[PAYWALL_DEBUG] [${purchaseId}] ❌ Checkout session creation failed`);
        console.error(`[PAYWALL_DEBUG] [${purchaseId}] Error details:`, {
          errorType: error?.constructor?.name || typeof error,
          errorMessage: error?.message || String(error),
          errorStack: error instanceof Error ? error.stack : 'No stack trace',
          errorKeys: error ? Object.keys(error) : [],
          fullError: error,
        });
        log.error('[CustomPurchaseController] Checkout session creation failed', { error });
        logTelemetry('checkout_session_failed', {
          user_id: userId,
          product_id: params.productId,
          error: error.message
        });
        Alert.alert('Checkout unavailable', 'We could not start the checkout session. Please try again shortly.');
        return { type: 'failed', error: 'Failed to create checkout session' };
      }

      if (!url) {
        console.error(`[PAYWALL_DEBUG] [${purchaseId}] ❌ No checkout URL returned`);
        log.error('[CustomPurchaseController] No checkout URL returned');
        Alert.alert('Checkout unavailable', 'No checkout URL was returned. Please try again.');
        return { type: 'failed', error: 'No checkout URL available' };
      }

      log.info('[CustomPurchaseController] Opening checkout URL', { url });
      console.log(`[PAYWALL_DEBUG] [${purchaseId}] ✅ Checkout URL received: ${url}`);
      logTelemetry('checkout_url_opened', {
        user_id: userId,
        product_id: params.productId,
        platform: params.platform
      });

      // Open the Stripe checkout URL
      console.log(`[PAYWALL_DEBUG] [${purchaseId}] Checking if URL can be opened...`);
      const canOpen = await Linking.canOpenURL(url);
      console.log(`[PAYWALL_DEBUG] [${purchaseId}] canOpenURL result: ${canOpen}`);
      
      if (canOpen) {
        console.log(`[PAYWALL_DEBUG] [${purchaseId}] Opening checkout URL...`);
        await Linking.openURL(url);
        console.log(`[PAYWALL_DEBUG] [${purchaseId}] ✅ Checkout URL opened successfully`);
        Alert.alert('Complete your purchase', 'Checkout has opened in your browser. Return here once finished.');

        // Trigger subscription status refresh in case user completes purchase quickly
        // This is a best-effort refresh - webhooks will handle the final status update
        setTimeout(async () => {
          try {
            await syncSubscriptionStatus(userId);
            log.info('[CustomPurchaseController] Post-checkout subscription refresh completed', { userId });
          } catch (error) {
            log.warn('[CustomPurchaseController] Post-checkout subscription refresh failed', { error });
          }
        }, 2000); // Wait 2 seconds for potential quick completion

        const pollStart = Date.now();
        const pollInterval = setInterval(async () => {
          const latestUser = useAuthStore.getState().user;
          if (!latestUser?.id) {
            clearInterval(pollInterval);
            return;
          }
          try {
            await syncSubscriptionStatus(latestUser.id);
            if (useAuthStore.getState().isPro) {
              logTelemetry('subscription_polled_success', { user_id: latestUser.id });
              clearInterval(pollInterval);
            }
          } catch (error) {
            console.warn('[CustomPurchaseController] Polling subscription status failed', error);
          }

          if (Date.now() - pollStart > 60000) {
            clearInterval(pollInterval);
          }
        }, 5000);

        // Return pending since we don't know the result yet
        // Superwall will handle the result via webhooks and subscription status updates
        console.log(`[PAYWALL_DEBUG] [${purchaseId}] ✅ Returning pending result - purchase flow initiated`);
        return { type: 'pending' };
      } else {
        console.error(`[PAYWALL_DEBUG] [${purchaseId}] ❌ Cannot open checkout URL`);
        log.error('[CustomPurchaseController] Cannot open checkout URL');
        Alert.alert('Checkout unavailable', 'Unable to open the checkout URL on this device.');
        return { type: 'failed', error: 'Cannot open checkout URL' };
      }

    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`[PAYWALL_DEBUG] [${purchaseId}] ❌ Purchase failed - caught exception`);
      console.error(`[PAYWALL_DEBUG] [${purchaseId}] Error details:`, {
        errorType: error?.constructor?.name || typeof error,
        errorMessage: message,
        errorStack: error instanceof Error ? error.stack : 'No stack trace',
        errorKeys: error ? Object.keys(error) : [],
        fullError: error,
        productId: params.productId,
        platform: params.platform,
      });
      log.error('[CustomPurchaseController] Purchase failed', { error: message, productId: params.productId, platform: params.platform });
      logTelemetry('purchase_failed', {
        product_id: params.productId,
        platform: params.platform,
        error: message
      });
      Alert.alert('Purchase failed', 'Something went wrong while starting your purchase. Please try again later.');
      return { type: 'failed', error: message };
    }
  },

  async onPurchaseRestore(): Promise<RestoreResult | undefined> {
    const restoreId = `RESTORE-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    console.log(`[PAYWALL_DEBUG] [${restoreId}] onPurchaseRestore called at ${new Date().toISOString()}`);
    
    try {
      log.info('[CustomPurchaseController] Restore purchases called');

      // For web-based checkout, restoration happens via webhooks
      // We'll check if the user has active entitlements
      const userId = useAuthStore.getState().user?.id;
      console.log(`[PAYWALL_DEBUG] [${restoreId}] Restore - userId: ${userId || 'null'}`);

      if (userId) {
        console.log(`[PAYWALL_DEBUG] [${restoreId}] Syncing subscription status...`);
        await syncSubscriptionStatus(userId);
        console.log(`[PAYWALL_DEBUG] [${restoreId}] ✅ Subscription status synced`);
      }

      logTelemetry('purchases_restored', { user_id: userId });
      console.log(`[PAYWALL_DEBUG] [${restoreId}] ✅ Returning restored result`);
      return { type: 'restored' };

    } catch (error) {
      console.error(`[PAYWALL_DEBUG] [${restoreId}] ❌ Restore purchases failed`);
      console.error(`[PAYWALL_DEBUG] [${restoreId}] Error details:`, {
        errorType: error?.constructor?.name || typeof error,
        errorMessage: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : 'No stack trace',
        errorKeys: error ? Object.keys(error) : [],
        fullError: error,
      });
      log.error('[CustomPurchaseController] Restore purchases failed', { error });
      logTelemetry('purchase_restore_failed', { error: error instanceof Error ? error.message : String(error) });
      return { type: 'failed', error: 'Failed to restore purchases' };
    }
  },
};
