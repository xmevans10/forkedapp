/**
 * Billing Store
 * Manages entitlement state, usage data, and paywall visibility
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  UserEntitlement,
  UsageData,
  QuotaCheck,
  TierConfig,
  SubscriptionTier,
} from '@types/billing';
import {
  getUserEntitlement,
  getUserUsage,
  checkQuota,
  getAllTierConfigs,
} from '@services/billing';

interface BillingState {
  // State
  entitlement: UserEntitlement | null;
  usage: UsageData | null;
  quotaCheck: QuotaCheck | null;
  tierConfigs: TierConfig[];
  loading: boolean;
  error: string | null;
  
  // Paywall state
  paywallVisible: boolean;
  paywallReason: string | null;
  
  // Actions
  fetchEntitlement: (userId: string) => Promise<void>;
  fetchUsage: (userId: string) => Promise<void>;
  fetchQuotaCheck: (userId: string) => Promise<void>;
  fetchTierConfigs: () => Promise<void>;
  refreshAll: (userId: string) => Promise<void>;
  showPaywall: (reason?: string) => void;
  hidePaywall: () => void;
  clearError: () => void;
  reset: () => void;
}

const initialState = {
  entitlement: null,
  usage: null,
  quotaCheck: null,
  tierConfigs: [],
  loading: false,
  error: null,
  paywallVisible: false,
  paywallReason: null,
};

export const useBillingStore = create<BillingState>()(
  persist(
    (set, get) => ({
      ...initialState,

      // Fetch user's entitlement
      fetchEntitlement: async (userId: string) => {
        set({ loading: true, error: null });
        
        try {
          const { entitlement, error } = await getUserEntitlement(userId);
          
          if (error) {
            set({ error: error.message, loading: false });
            return;
          }
          
          set({ entitlement, loading: false });
        } catch (error) {
          console.error('[BillingStore] Failed to fetch entitlement:', error);
          set({ 
            error: error instanceof Error ? error.message : 'Failed to fetch entitlement',
            loading: false 
          });
        }
      },

      // Fetch user's current usage
      fetchUsage: async (userId: string) => {
        set({ loading: true, error: null });
        
        try {
          const { usage, error } = await getUserUsage(userId);
          
          if (error) {
            set({ error: error.message, loading: false });
            return;
          }
          
          set({ usage, loading: false });
        } catch (error) {
          console.error('[BillingStore] Failed to fetch usage:', error);
          set({ 
            error: error instanceof Error ? error.message : 'Failed to fetch usage',
            loading: false 
          });
        }
      },

      // Fetch quota check
      fetchQuotaCheck: async (userId: string) => {
        set({ loading: true, error: null });
        
        try {
          const { quotaCheck, error } = await checkQuota(userId);
          
          if (error) {
            set({ error: error.message, loading: false });
            return;
          }
          
          set({ quotaCheck, loading: false });
        } catch (error) {
          console.error('[BillingStore] Failed to fetch quota check:', error);
          set({ 
            error: error instanceof Error ? error.message : 'Failed to check quota',
            loading: false 
          });
        }
      },

      // Fetch tier configurations
      fetchTierConfigs: async () => {
        try {
          const { configs, error } = await getAllTierConfigs();
          
          if (error) {
            console.error('[BillingStore] Failed to fetch tier configs:', error);
            return;
          }
          
          set({ tierConfigs: configs });
        } catch (error) {
          console.error('[BillingStore] Failed to fetch tier configs:', error);
        }
      },

      // Refresh all billing data
      refreshAll: async (userId: string) => {
        set({ loading: true, error: null });
        
        try {
          await Promise.all([
            get().fetchEntitlement(userId),
            get().fetchUsage(userId),
            get().fetchQuotaCheck(userId),
          ]);
        } catch (error) {
          console.error('[BillingStore] Failed to refresh billing data:', error);
          set({ 
            error: error instanceof Error ? error.message : 'Failed to refresh billing data',
            loading: false 
          });
        }
      },

      // Show paywall modal
      showPaywall: (reason?: string) => {
        set({ 
          paywallVisible: true,
          paywallReason: reason || null 
        });
      },

      // Hide paywall modal
      hidePaywall: () => {
        set({ 
          paywallVisible: false,
          paywallReason: null 
        });
      },

      // Clear error
      clearError: () => {
        set({ error: null });
      },

      // Reset store
      reset: () => {
        set(initialState);
      },
    }),
    {
      name: 'billing-store',
      storage: {
        getItem: async (name) => {
          const value = await AsyncStorage.getItem(name);
          return value ? JSON.parse(value) : null;
        },
        setItem: async (name, value) => {
          await AsyncStorage.setItem(name, JSON.stringify(value));
        },
        removeItem: async (name) => {
          await AsyncStorage.removeItem(name);
        },
      },
      // Only persist entitlement and tier configs (not usage/quota which changes frequently)
      partialize: (state) => ({
        entitlement: state.entitlement,
        tierConfigs: state.tierConfigs,
      }),
    }
  )
);

