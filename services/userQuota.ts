/**
 * User Recipe Quota Management
 * Handles recipe generation limits for free vs Pro users
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';
import { useAuthStore } from '@stores/authStore';
import { logTelemetry } from '@utils/telemetry';

const STORAGE_KEY = 'user-recipe-quota';
const FREE_USER_DAILY_LIMIT = 3;
const QUOTA_RESET_HOURS = 24;

interface UserQuotaState {
  userId: string;
  recipesGenerated: number;
  lastResetTime: number;
  periodStart: number; // Start of current 24-hour period
}

/**
 * Get current user's recipe quota state
 */
async function getUserQuotaState(userId: string): Promise<UserQuotaState> {
  try {
    const stored = await AsyncStorage.getItem(`${STORAGE_KEY}:${userId}`);
    if (stored) {
      const parsed = JSON.parse(stored) as UserQuotaState;

      // Check if we need to reset the quota (new 24-hour period)
      const now = Date.now();
      const hoursSinceReset = (now - parsed.periodStart) / (1000 * 60 * 60);

      if (hoursSinceReset >= QUOTA_RESET_HOURS) {
        // Reset quota for new period
        const newState: UserQuotaState = {
          userId,
          recipesGenerated: 0,
          lastResetTime: now,
          periodStart: now,
        };
        await AsyncStorage.setItem(`${STORAGE_KEY}:${userId}`, JSON.stringify(newState));

        logTelemetry('recipe_quota_reset', {
          user_id: userId,
          previous_count: parsed.recipesGenerated,
          hours_elapsed: hoursSinceReset,
        });

        return newState;
      }

      return parsed;
    }
  } catch (error) {
    console.error('[UserQuota] Error loading quota state:', error);
  }

  // Create new state for user
  const newState: UserQuotaState = {
    userId,
    recipesGenerated: 0,
    lastResetTime: Date.now(),
    periodStart: Date.now(),
  };

  try {
    await AsyncStorage.setItem(`${STORAGE_KEY}:${userId}`, JSON.stringify(newState));
  } catch (error) {
    console.error('[UserQuota] Error saving new quota state:', error);
  }

  return newState;
}

/**
 * Update user's recipe count
 */
async function updateRecipeCount(userId: string, increment: number = 1): Promise<UserQuotaState> {
  const currentState = await getUserQuotaState(userId);
  const newState: UserQuotaState = {
    ...currentState,
    recipesGenerated: currentState.recipesGenerated + increment,
    lastResetTime: Date.now(),
  };

  try {
    await AsyncStorage.setItem(`${STORAGE_KEY}:${userId}`, JSON.stringify(newState));
  } catch (error) {
    console.error('[UserQuota] Error saving updated quota state:', error);
  }

  return newState;
}

/**
 * Check if user can generate more recipes
 * Returns quota status for free users, unlimited for Pro users
 */
export async function checkRecipeQuota(userId: string): Promise<{
  canGenerate: boolean;
  remainingRecipes?: number;
  quotaResetTime?: number;
  reason?: 'pro_user' | 'quota_available' | 'quota_exceeded';
}> {
  console.log('[UserQuota] checkRecipeQuota called for user:', userId);
  const authState = useAuthStore.getState();
  let { isPro } = authState;
  console.log('[UserQuota] Initial isPro status:', isPro);

  // If user is marked as Pro but last sync was older than 5 minutes, re-sync to verify
  if (isPro) {
    const { lastSubscriptionSyncAt } = authState;
    const now = Date.now();
    const fiveMinutes = 5 * 60 * 1000;

    if (!lastSubscriptionSyncAt || (now - lastSubscriptionSyncAt) > fiveMinutes) {
      console.log('[UserQuota] Re-syncing subscription status for Pro user');
      try {
        const { getSubscriptionStatus } = await import('./subscriptionState');
        const { isPro: freshIsPro } = await getSubscriptionStatus(userId);
        console.log('[UserQuota] Fresh subscription status:', freshIsPro);
        isPro = freshIsPro;
        
        // Update store if status changed
        if (freshIsPro !== authState.isPro) {
          console.log('[UserQuota] Subscription status changed, updating store');
          await authState.updateSubscriptionStatus(freshIsPro);
        }
      } catch (error) {
        console.warn('[UserQuota] Error re-syncing subscription status during quota check:', error);
        // Proceed with cached isPro value if sync fails
      }
    }
  }

  // Pro users have unlimited recipes
  if (isPro) {
    console.log('[UserQuota] User is Pro - unlimited recipes');
    return {
      canGenerate: true,
      reason: 'pro_user',
    };
  }

  // Check quota for free users
  console.log('[UserQuota] Checking quota for free user');
  const quotaState = await getUserQuotaState(userId);
  console.log('[UserQuota] Quota state:', quotaState);
  const remaining = Math.max(0, FREE_USER_DAILY_LIMIT - quotaState.recipesGenerated);
  console.log('[UserQuota] Remaining recipes:', remaining);

  if (remaining > 0) {
    console.log('[UserQuota] Quota available - can generate');
    return {
      canGenerate: true,
      remainingRecipes: remaining - 1, // Remaining after this generation
      reason: 'quota_available',
    };
  }

  // Quota exceeded
  console.log('[UserQuota] Quota exceeded for free user');
  const resetTime = quotaState.periodStart + (QUOTA_RESET_HOURS * 60 * 60 * 1000);
  return {
    canGenerate: false,
    remainingRecipes: 0,
    quotaResetTime: resetTime,
    reason: 'quota_exceeded',
  };
}

/**
 * Record a recipe generation and update quota
 * Should be called after successful recipe generation
 */
export async function recordRecipeGeneration(userId: string): Promise<void> {
  const { isPro } = useAuthStore.getState();

  // Only track quota for free users
  if (!isPro) {
    await updateRecipeCount(userId, 1);

    logTelemetry('recipe_generated_quota_tracked', {
      user_id: userId,
      is_pro: false,
    });
  } else {
    logTelemetry('recipe_generated_pro_user', {
      user_id: userId,
      is_pro: true,
    });
  }
}

/**
 * Reset quota when user becomes Pro (after purchase)
 */
export async function unlockPremiumQuota(userId: string): Promise<void> {
  try {
    // Clear the quota state since Pro users don't need it
    await AsyncStorage.removeItem(`${STORAGE_KEY}:${userId}`);

    logTelemetry('premium_quota_unlocked', {
      user_id: userId,
    });
  } catch (error) {
    console.error('[UserQuota] Error unlocking premium quota:', error);
    logTelemetry('premium_quota_unlock_error', {
      user_id: userId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

/**
 * Get quota status for UI display
 */
export async function getQuotaDisplayInfo(userId: string): Promise<{
  isPro: boolean;
  recipesRemaining?: number;
  nextResetTime?: number;
  totalLimit?: number;
}> {
  const { isPro } = useAuthStore.getState();

  if (isPro) {
    return { isPro: true };
  }

  const quotaState = await getUserQuotaState(userId);
  const remaining = Math.max(0, FREE_USER_DAILY_LIMIT - quotaState.recipesGenerated);
  const resetTime = quotaState.periodStart + (QUOTA_RESET_HOURS * 60 * 60 * 1000);

  return {
    isPro: false,
    recipesRemaining: remaining,
    nextResetTime: resetTime,
    totalLimit: FREE_USER_DAILY_LIMIT,
  };
}

/**
 * Force reset quota (for testing/admin purposes)
 */
export async function resetUserQuota(userId: string): Promise<void> {
  const newState: UserQuotaState = {
    userId,
    recipesGenerated: 0,
    lastResetTime: Date.now(),
    periodStart: Date.now(),
  };

  await AsyncStorage.setItem(`${STORAGE_KEY}:${userId}`, JSON.stringify(newState));

  logTelemetry('user_quota_manual_reset', {
    user_id: userId,
  });
}
