import { create } from 'zustand';
import {
  initConnection,
  endConnection,
  getSubscriptions,
  getAvailablePurchases,
  requestSubscription,
  finishTransaction,
  Purchase,
  PurchaseError,
  Subscription,
  purchaseUpdatedListener,
  purchaseErrorListener,
} from 'react-native-iap';
import { supabase } from '@services/supabase';
import { useAuthStore } from './authStore';
import { logTelemetry } from '@utils/telemetry';
import { log } from '@lib/logger';

// Product IDs - these should match your App Store Connect configuration
const PRODUCT_IDS = {
  PRO_MONTHLY: 'XPKMJBQNRWTEAFVSLZGYHUIOCD',
} as const;

export type ProductId = typeof PRODUCT_IDS[keyof typeof PRODUCT_IDS];

interface SubscriptionState {
  // Connection state
  isInitialized: boolean;
  isConnecting: boolean;
  connectionError: string | null;

  // Products
  products: Subscription[];
  isLoadingProducts: boolean;
  productsError: string | null;

  // Purchase state
  isPurchasing: boolean;
  purchaseError: string | null;
  lastPurchase: Purchase | null;

  // Actions
  initialize: () => Promise<void>;
  cleanup: () => Promise<void>;
  loadProducts: () => Promise<void>;
  purchaseProduct: (productId: ProductId) => Promise<boolean>;
  restorePurchases: () => Promise<boolean>;
  validateReceipt: (receiptData: string) => Promise<{
    success: boolean;
    isPro: boolean;
    isTrial?: boolean;
    expiresAt?: string | null;
  }>;
}

export const useSubscriptionStore = create<SubscriptionState>((set, get) => ({
  // Initial state
  isInitialized: false,
  isConnecting: false,
  connectionError: null,
  products: [],
  isLoadingProducts: false,
  productsError: null,
  isPurchasing: false,
  purchaseError: null,
  lastPurchase: null,

  // Initialize IAP connection and set up listeners
  initialize: async () => {
    const state = get();
    if (state.isInitialized || state.isConnecting) {
      log.debug('[SubscriptionStore] Already initialized or connecting');
      return;
    }

    set({ isConnecting: true, connectionError: null });

    try {
      // Initialize IAP connection
      await initConnection();
      log.info('[SubscriptionStore] IAP connection initialized');

      set({ isInitialized: true, isConnecting: false });

      // Set up purchase listener
      const purchaseUpdateSubscription = purchaseUpdatedListener(async (purchase: Purchase) => {
        log.info('[SubscriptionStore] Purchase updated', {
          productId: purchase.productId,
          transactionId: purchase.transactionId,
        });

        set({ lastPurchase: purchase });

        try {
          // Validate receipt with backend
          const { validateReceipt } = get();
          const result = await validateReceipt(purchase.transactionReceipt);

          if (result.success) {
            // Finish the transaction
            await finishTransaction({ purchase, isConsumable: false });
            log.info('[SubscriptionStore] Purchase completed successfully');

            // Update auth store with new subscription status
            const { isPro, expiresAt, isTrial } = result;
            const expiryDate = expiresAt ? new Date(expiresAt) : undefined;
            await useAuthStore.getState().updateSubscriptionStatus(isPro, expiryDate, isTrial);

            set({ isPurchasing: false, purchaseError: null });

            logTelemetry('iap_purchase_success', {
              product_id: purchase.productId,
              user_id: useAuthStore.getState().user?.id,
            });
          } else {
            throw new Error('Receipt validation failed');
          }
        } catch (error) {
          log.error('[SubscriptionStore] Purchase validation error', { error });
          set({
            isPurchasing: false,
            purchaseError: error instanceof Error ? error.message : 'Purchase validation failed',
          });

          logTelemetry('iap_purchase_validation_error', {
            product_id: purchase.productId,
            error: error instanceof Error ? error.message : String(error),
            user_id: useAuthStore.getState().user?.id,
          });
        }
      });

      // Set up error listener
      const purchaseErrorSubscription = purchaseErrorListener((error: PurchaseError) => {
        log.error('[SubscriptionStore] Purchase error', { error });

        // Don't show error for user cancellation
        if (error.code !== 'E_USER_CANCELLED') {
          set({
            isPurchasing: false,
            purchaseError: error.message || 'Purchase failed',
          });

          logTelemetry('iap_purchase_error', {
            code: error.code,
            message: error.message,
            user_id: useAuthStore.getState().user?.id,
          });
        } else {
          set({ isPurchasing: false });
          logTelemetry('iap_purchase_cancelled', {
            user_id: useAuthStore.getState().user?.id,
          });
        }
      });

      // Store subscriptions for cleanup
      (get as any).__purchaseUpdateSubscription = purchaseUpdateSubscription;
      (get as any).__purchaseErrorSubscription = purchaseErrorSubscription;

      // Load products after initialization
      await get().loadProducts();

    } catch (error) {
      // Check if error is due to IAP not being available (e.g., in simulator)
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorCode = (error as any)?.code;
      const isIAPNotAvailable = errorCode === 'E_IAP_NOT_AVAILABLE' || errorMessage.includes('E_IAP_NOT_AVAILABLE');

      if (isIAPNotAvailable) {
        // IAP not available is expected in simulator - log at debug level
        log.debug('[SubscriptionStore] IAP not available (expected in simulator)', { error: errorMessage });
        set({
          isConnecting: false,
          connectionError: null, // Don't set error for expected simulator case
        });
      } else {
        // Real IAP errors should be logged as errors
        log.error('[SubscriptionStore] IAP initialization error', { error });
        set({
          isConnecting: false,
          connectionError: errorMessage,
        });

        logTelemetry('iap_init_error', {
          error: errorMessage,
        });
      }
    }
  },

  // Clean up IAP connection
  cleanup: async () => {
    try {
      // Remove listeners
      const purchaseUpdateSubscription = (get as any).__purchaseUpdateSubscription;
      const purchaseErrorSubscription = (get as any).__purchaseErrorSubscription;

      if (purchaseUpdateSubscription) {
        purchaseUpdateSubscription.remove();
      }
      if (purchaseErrorSubscription) {
        purchaseErrorSubscription.remove();
      }

      // End connection
      await endConnection();
      log.info('[SubscriptionStore] IAP connection closed');

      set({
        isInitialized: false,
        products: [],
        lastPurchase: null,
      });
    } catch (error) {
      // Check if error is due to IAP not being available (e.g., in simulator)
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorCode = (error as any)?.code;
      const isIAPNotAvailable = errorCode === 'E_IAP_NOT_AVAILABLE' || errorMessage.includes('E_IAP_NOT_AVAILABLE');

      if (isIAPNotAvailable) {
        // IAP not available is expected in simulator - log at debug level
        log.debug('[SubscriptionStore] IAP not available during cleanup (expected in simulator)', { error: errorMessage });
      } else {
        // Real IAP errors should be logged as errors
        log.error('[SubscriptionStore] Error closing IAP connection', { error });
      }
    }
  },

  // Load available products from App Store
  loadProducts: async () => {
    set({ isLoadingProducts: true, productsError: null });

    try {
      const productIds = Object.values(PRODUCT_IDS);
      const subscriptions = await getSubscriptions({ skus: productIds });

      log.info('[SubscriptionStore] Products loaded', {
        count: subscriptions.length,
        products: subscriptions.map(p => p.productId),
      });

      set({
        products: subscriptions,
        isLoadingProducts: false,
      });

      logTelemetry('iap_products_loaded', {
        count: subscriptions.length,
      });
    } catch (error) {
      log.error('[SubscriptionStore] Error loading products', { error });
      set({
        isLoadingProducts: false,
        productsError: error instanceof Error ? error.message : 'Failed to load products',
      });

      logTelemetry('iap_products_load_error', {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  },

  // Purchase a subscription product
  purchaseProduct: async (productId: ProductId): Promise<boolean> => {
    const state = get();

    if (!state.isInitialized) {
      log.error('[SubscriptionStore] Cannot purchase: IAP not initialized');
      set({ purchaseError: 'Payment system not ready. Please try again.' });
      return false;
    }

    if (state.isPurchasing) {
      log.warn('[SubscriptionStore] Purchase already in progress');
      return false;
    }

    set({ isPurchasing: true, purchaseError: null });

    try {
      log.info('[SubscriptionStore] Initiating purchase', { productId });

      await requestSubscription({ sku: productId });

      logTelemetry('iap_purchase_initiated', {
        product_id: productId,
        user_id: useAuthStore.getState().user?.id,
      });

      // The purchase will be handled by the purchaseUpdatedListener
      return true;
    } catch (error) {
      log.error('[SubscriptionStore] Purchase request error', { error });

      const errorMessage = error instanceof Error ? error.message : 'Purchase failed';
      set({
        isPurchasing: false,
        purchaseError: errorMessage,
      });

      logTelemetry('iap_purchase_request_error', {
        product_id: productId,
        error: errorMessage,
        user_id: useAuthStore.getState().user?.id,
      });

      return false;
    }
  },

  // Restore previous purchases
  restorePurchases: async (): Promise<boolean> => {
    const state = get();

    if (!state.isInitialized) {
      log.error('[SubscriptionStore] Cannot restore: IAP not initialized');
      set({ purchaseError: 'Payment system not ready. Please try again.' });
      return false;
    }

    set({ isPurchasing: true, purchaseError: null });

    try {
      log.info('[SubscriptionStore] Restoring purchases');

      // Get available purchases (active subscriptions)
      const availablePurchases = await getAvailablePurchases();

      if (availablePurchases.length === 0) {
        set({ isPurchasing: false });
        log.info('[SubscriptionStore] No purchases to restore');
        return false;
      }

      log.info('[SubscriptionStore] Found purchases to restore', {
        count: availablePurchases.length,
        productIds: availablePurchases.map(p => p.productId),
      });

      logTelemetry('iap_restore_initiated', {
        count: availablePurchases.length,
        user_id: useAuthStore.getState().user?.id,
      });

      // Process each purchase through the validation flow
      // This will trigger the purchase listener for each valid subscription
      let restoredCount = 0;
      for (const purchase of availablePurchases) {
        try {
          // Validate receipt with backend
          const { validateReceipt } = get();
          const result = await validateReceipt(purchase.transactionReceipt);

          if (result.success && result.isPro) {
            // Finish the transaction
            await finishTransaction({ purchase, isConsumable: false });
            
            // Update auth store with subscription status
            const expiryDate = result.expiresAt ? new Date(result.expiresAt) : undefined;
            await useAuthStore.getState().updateSubscriptionStatus(true, expiryDate, result.isTrial);
            
            restoredCount++;
            log.info('[SubscriptionStore] Purchase restored', {
              productId: purchase.productId,
              transactionId: purchase.transactionId,
            });
          }
        } catch (error) {
          log.error('[SubscriptionStore] Error restoring purchase', {
            productId: purchase.productId,
            error,
          });
        }
      }

      set({ isPurchasing: false });

      try {
        const userId = useAuthStore.getState().user?.id;
        if (userId) {
          const { syncSubscriptionStatus } = await import('@services/subscriptionState');
          await syncSubscriptionStatus(userId);
        }
      } catch (error) {
        log.error('[SubscriptionStore] Failed to sync subscription after restore', { error });
      }

      if (restoredCount > 0) {
        log.info('[SubscriptionStore] Restored purchases successfully', { count: restoredCount });
        logTelemetry('iap_restore_completed', {
          count: restoredCount,
          user_id: useAuthStore.getState().user?.id,
        });
        return true;
      } else {
        log.info('[SubscriptionStore] No valid purchases found to restore');
        logTelemetry('iap_restore_no_purchases', {
          user_id: useAuthStore.getState().user?.id,
        });
        return false;
      }
    } catch (error) {
      log.error('[SubscriptionStore] Restore purchases error', { error });
      set({
        isPurchasing: false,
        purchaseError: error instanceof Error ? error.message : 'Failed to restore purchases',
      });

      logTelemetry('iap_restore_error', {
        error: error instanceof Error ? error.message : String(error),
        user_id: useAuthStore.getState().user?.id,
      });

      return false;
    }
  },

  // Validate receipt with backend
  validateReceipt: async (
    receiptData: string
  ): Promise<{ success: boolean; isPro: boolean; isTrial?: boolean; expiresAt?: string | null }> => {
    try {
      const { session } = useAuthStore.getState();
      if (!session?.access_token) {
        throw new Error('No auth session available');
      }

      const supabaseUrl = supabase.supabaseUrl;
      const response = await fetch(`${supabaseUrl}/functions/v1/validate-apple-receipt`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ receiptData }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }

      const data = await response.json();
      return {
        success: data.success,
        isPro: data.isPro || false,
        isTrial: data.isTrial || false,
        expiresAt: data.expiresAt ?? null,
      };
    } catch (error) {
      log.error('[SubscriptionStore] Receipt validation error', { error });
      throw error;
    }
  },
}));

// Export product IDs for use in components
export { PRODUCT_IDS };
