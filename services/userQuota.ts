/**
 * User Recipe Quota Management
 * Handles recipe generation limits for free vs Pro users
 * Uses server-side RPC for authoritative quota checks (no client-side AsyncStorage)
 */

import { supabase } from './supabase';
import { useAuthStore } from '@stores/authStore';
import { logTelemetry } from '@utils/telemetry';
import { log } from '../lib/logger';

export interface UsageData {
  tier: string;
  periodStart?: string;
  periodEnd?: string;
  billingStatus?: string;
  isOverQuota?: boolean;
  overageCostEstimate?: number;
  recipes: {
    remaining?: number;
    limit?: number;
    unlimited: boolean;
  };
}

/**
 * Check if user can generate more recipes
 * Uses server-side RPC for all users (free and pro)
 * Returns quota status with remaining recipes and reset time
 */
export async function checkRecipeQuota(userId: string): Promise<{
  canGenerate: boolean;
  remainingRecipes?: number;
  quotaResetTime?: number;
  reason?: 'quota_available' | 'quota_exceeded' | 'billing_delinquent' | 'user_banned' | 'hard_cap_exceeded';
  billingStatus?: string;
  isOverQuota?: boolean;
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
    const reason = result.reason as string;
    const recipesUsed = result.recipes_used as number;
    const recipesQuota = result.recipes_quota as number;
    const billingStatus = result.billing_status as string;
    const isOverQuota = result.is_over_quota as boolean;

    log.info('[UserQuota] Quota check result', {
      allowed,
      reason,
      recipesUsed,
      recipesQuota,
      billingStatus,
      isOverQuota,
    });

    if (allowed) {
      const remaining = Math.max(0, recipesQuota - recipesUsed - 1); // -1 for next generation
      return {
        canGenerate: true,
        remainingRecipes: remaining,
        reason: 'quota_available',
        billingStatus,
        isOverQuota: false,
      };
    } else {
      // Quota exceeded or other block reason
      return {
        canGenerate: false,
        remainingRecipes: 0,
        reason: reason as any,
        billingStatus,
        isOverQuota: true,
      };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    log.error('[UserQuota] Unexpected error during quota check', { error: message });
    // Fallback: allow generation if check fails
    return {
      canGenerate: true,
      reason: 'quota_available',
      isOverQuota: false,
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

    // For new unified quota model, entitlements are managed server-side
    // This function now just ensures the user has premium entitlements
    // The actual quota limits are enforced by the database RPCs
    const newTier = 'premium';

    const updateData = {
      tier: newTier,
      recipes_quota: 75, // Premium gets 75 recipes per month
      images_quota: 75, // Unified quota, but images are unlimited
      unlimited_images: true, // Premium gets unlimited images
      updated_at: new Date().toISOString(),
    };

    if (existingEntitlement) {
      // Update existing record
      const { error } = await supabase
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
    } else {
      // Create new record
      const { error } = await supabase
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
    }

    log.info('[UserQuota] Successfully unlocked premium quota', {
      userId,
      oldTier: currentTier,
      newTier,
      recipesQuota: 75,
      unlimitedImages: true,
    });

    logTelemetry('premium_quota_unlocked', {
      user_id: userId,
      old_tier: currentTier,
      new_tier: newTier,
      recipes_quota: 75,
      unlimited_images: true,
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

/**
 * Get comprehensive usage status for UI display
 * Calls the new get_usage_status_detailed RPC for structured usage data with billing status
 */
export async function getUsageStatus(userId: string): Promise<UsageData | null> {
  log.info('[UserQuota] getUsageStatus called', { userId });

  try {
    const { data, error } = await supabase.rpc('get_usage_status_detailed', {
      p_user_id: userId,
    });

    if (error) {
      log.error('[UserQuota] RPC error', { error: error.message });
      return null;
    }

    if (!data || !Array.isArray(data) || data.length === 0) {
      log.warn('[UserQuota] No usage data returned');
      return null;
    }

    const usage = data[0]; // RPC returns array with single row

    // Calculate remaining recipes (limit - used)
    const recipesUsed = usage.recipes_used || 0;
    const recipesLimit = usage.recipes_limit || 0;
    const recipesRemaining = Math.max(0, recipesLimit - recipesUsed);

    const result: UsageData = {
      tier: usage.tier || 'free',
      periodEnd: usage.period_end,
      recipes: {
        remaining: recipesRemaining,
        limit: recipesLimit,
        unlimited: usage.tier === 'unlimited',
      },
      billingStatus: usage.billing_status,
      isOverQuota: usage.is_over_quota,
      overageCostEstimate: usage.overage_cost_estimate,
    };

    log.info('[UserQuota] Usage status retrieved', {
      tier: result.tier,
      recipesRemaining: result.recipes.remaining,
      billingStatus: result.billingStatus,
      isOverQuota: result.isOverQuota,
    });

    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    log.error('[UserQuota] Error getting usage status', { error: message });
    return null;
  }
}

/**
 * Map edge function quota response to UsageData format
 * Used to update UI after generation attempts
 */
export function mapEdgeQuotaToUsage(quotaResponse: any): UsageData | null {
  if (!quotaResponse || typeof quotaResponse !== 'object') {
    return null;
  }

  try {
    return {
      tier: quotaResponse.tier || 'free',
      periodEnd: quotaResponse.periodEnd,
      recipes: {
        remaining: quotaResponse.recipes?.remaining,
        limit: quotaResponse.recipes?.limit,
        unlimited: quotaResponse.recipes?.unlimited || false,
      },
    };
  } catch (error) {
    log.error('[UserQuota] Error mapping edge quota', { error });
    return null;
  }
}
