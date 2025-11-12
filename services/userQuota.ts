/**
 * User Recipe Quota Management
 * Handles recipe generation limits for free vs Pro users
 * Uses server-side RPC for authoritative quota checks (no client-side AsyncStorage)
 */

import { supabase } from './supabase';
import { useAuthStore } from '@stores/authStore';
import { logTelemetry } from '@utils/telemetry';
import { log } from '../lib/logger';

/**
 * Check if user can generate more recipes
 * Uses server-side RPC for all users (free and pro)
 * Returns quota status with remaining recipes and reset time
 */
export async function checkRecipeQuota(userId: string): Promise<{
  canGenerate: boolean;
  remainingRecipes?: number;
  quotaResetTime?: number;
  reason?: 'quota_available' | 'quota_exceeded';
}> {
  log.info('[UserQuota] checkRecipeQuota called', { userId });

  try {
    // Use server-side RPC for authoritative quota check (all users)
    const { data: quotaData, error: quotaError } = await supabase.rpc(
      'can_user_generate_recipe',
      {
        p_user_id: userId,
      }
    );

    if (quotaError) {
      log.error('[UserQuota] RPC quota check failed', { error: quotaError.message });
      // Fallback: allow generation if database check fails (permissive)
      return {
        canGenerate: true,
        reason: 'quota_available',
      };
    }

    if (!quotaData || quotaData.length === 0) {
      log.warn('[UserQuota] No quota data returned from RPC');
      return {
        canGenerate: true,
        reason: 'quota_available',
      };
    }

    const result = quotaData[0];
    const allowed = result.allowed as boolean;
    const recipesUsed = result.recipes_used as number;
    const recipesQuota = result.recipes_quota as number;

    log.info('[UserQuota] Quota check result', {
      allowed,
      recipesUsed,
      recipesQuota,
    });

    if (allowed) {
      const remaining = Math.max(0, recipesQuota - recipesUsed - 1); // -1 for next generation
      return {
        canGenerate: true,
        remainingRecipes: remaining,
        reason: 'quota_available',
      };
    } else {
      // Quota exceeded
      return {
        canGenerate: false,
        remainingRecipes: 0,
        reason: 'quota_exceeded',
      };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    log.error('[UserQuota] Unexpected error during quota check', { error: message });
    // Fallback: allow generation if check fails
    return {
      canGenerate: true,
      reason: 'quota_available',
    };
  }
}

/**
 * Record a recipe generation
 * @deprecated Quota recording now happens server-side in Edge Functions
 */
export async function recordRecipeGeneration(userId: string): Promise<void> {
  // Quota is now managed entirely server-side by Edge Functions
  logTelemetry('recipe_generated', {
    user_id: userId,
  });
}

/**
 * Unlock premium quotas for Pro users
 * Updates user entitlements to reflect premium status and increased limits
 */
export async function unlockPremiumQuota(userId: string): Promise<void> {
  log.info('[UserQuota] unlockPremiumQuota called', { userId });

  try {
    // Get current user entitlements
    const { data: existingEntitlement, error: fetchError } = await supabase
      .from('user_entitlements')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (fetchError && fetchError.code !== 'PGRST116') { // PGRST116 = no rows
      log.error('[UserQuota] Failed to fetch existing entitlement', {
        error: fetchError.message,
        userId,
      });
      throw new Error(`Failed to fetch user entitlement: ${fetchError.message}`);
    }

    const currentTier = existingEntitlement?.tier || 'free';
    const isAlreadyPremium = ['plus', 'pro'].includes(currentTier);

    if (isAlreadyPremium) {
      log.info('[UserQuota] User already has premium tier', {
        userId,
        currentTier,
      });
      return;
    }

    // Determine new tier and quotas based on subscription status
    const { subscriptionStatus } = useAuthStore.getState();
    const isTrial = subscriptionStatus === 'trialing';
    const isActive = subscriptionStatus === 'active';

    let newTier: string;
    let newRecipesQuota: number;
    let newImagesQuota: number;

    if (isTrial) {
      // Trial users get Pro-level limits
      newTier = 'pro';
      newRecipesQuota = 100; // Trial Pro limit
      newImagesQuota = 50;  // Trial Pro limit
    } else if (isActive) {
      // Paid Pro users get Pro limits
      newTier = 'pro';
      newRecipesQuota = 100; // Paid Pro limit
      newImagesQuota = 50;  // Paid Pro limit
    } else {
      // Fallback to Plus tier for any other premium status
      newTier = 'plus';
      newRecipesQuota = 50;  // Plus limit
      newImagesQuota = 25;  // Plus limit
    }

    const updateData = {
      tier: newTier,
      recipes_quota: newRecipesQuota,
      images_quota: newImagesQuota,
      unlimited_images: newTier === 'pro', // Pro gets unlimited images
      updated_at: new Date().toISOString(),
    };

    let result;
    if (existingEntitlement) {
      // Update existing record
      const { data, error } = await supabase
        .from('user_entitlements')
        .update(updateData)
        .eq('user_id', userId)
        .select();

      if (error) {
        log.error('[UserQuota] Failed to update entitlement', {
          error: error.message,
          userId,
        });
        throw new Error(`Failed to update premium quota: ${error.message}`);
      }

      result = data;
    } else {
      // Create new record
      const { data, error } = await supabase
        .from('user_entitlements')
        .insert({
          user_id: userId,
          ...updateData,
          current_period_start: new Date().toISOString(),
          current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days
        })
        .select();

      if (error) {
        log.error('[UserQuota] Failed to create entitlement', {
          error: error.message,
          userId,
        });
        throw new Error(`Failed to create premium quota: ${error.message}`);
      }

      result = data;
    }

    log.info('[UserQuota] Successfully unlocked premium quota', {
      userId,
      oldTier: currentTier,
      newTier,
      recipesQuota: newRecipesQuota,
      imagesQuota: newImagesQuota,
      unlimitedImages: newTier === 'pro',
      subscriptionStatus,
    });

    logTelemetry('premium_quota_unlocked', {
      user_id: userId,
      old_tier: currentTier,
      new_tier: newTier,
      recipes_quota: newRecipesQuota,
      images_quota: newImagesQuota,
      unlimited_images: newTier === 'pro',
      subscription_status: subscriptionStatus,
    });

  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    log.error('[UserQuota] unlockPremiumQuota failed', {
      error: message,
      userId,
    });

    logTelemetry('premium_quota_unlock_failed', {
      user_id: userId,
      error: message,
    });

    // Re-throw to let caller handle
    throw error;
  }
}

/**
 * Get quota status for UI display
 * Uses server-side RPC for all users
 */
export async function getQuotaDisplayInfo(userId: string): Promise<{
  isPro: boolean;
  recipesRemaining?: number;
  nextResetTime?: number;
  totalLimit?: number;
}> {
  try {
    const { data: quotaData, error: quotaError } = await supabase.rpc(
      'can_user_generate_recipe',
      {
        p_user_id: userId,
      }
    );

    if (quotaError || !quotaData || quotaData.length === 0) {
      log.error('[UserQuota] Error getting quota display info', { error: quotaError });
      return { isPro: false };
    }

    const result = quotaData[0];
    const recipesUsed = result.recipes_used as number;
    const recipesQuota = result.recipes_quota as number;
    const remaining = Math.max(0, recipesQuota - recipesUsed);

    // Check if pro from auth store
    const { isPro } = useAuthStore.getState();

    return {
      isPro,
      recipesRemaining: remaining,
      totalLimit: recipesQuota,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    log.error('[UserQuota] Error getting quota display info', { error: message });
    return { isPro: false };
  }
}
