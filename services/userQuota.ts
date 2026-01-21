/**
 * User Recipe Quota Management
 * Handles recipe generation limits for free vs Pro users
 * Uses server-side RPC for authoritative quota checks (no client-side AsyncStorage)
 */

import { supabase } from './supabase';
import { useAuthStore } from '@stores/authStore';
import { logTelemetry } from '@utils/telemetry';
import { log } from '../lib/logger';

const GENERATION_CONTEXT_RPC = 'get_user_generation_context';
const RECIPE_GENERATION_COST = 1;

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
  reason?: 'quota_available' | 'quota_exceeded' | 'billing_delinquent' | 'user_banned' | 'hard_cap_exceeded' | 'service_unavailable' | 'rate_limited';
  billingStatus?: string;
  isOverQuota?: boolean;
}> {
  log.info('[UserQuota] checkRecipeQuota called', { userId });

  try {
    const { data: quotaData, error: quotaError } = await supabase.rpc(
      GENERATION_CONTEXT_RPC,
      {
        p_user_id: userId,
        p_feature: 'recipe_package',
        p_cost: RECIPE_GENERATION_COST,
      }
    );

    if (quotaError) {
      log.error('[UserQuota] Generation context RPC failed - denying generation for security', {
        error: quotaError.message,
        code: quotaError.code,
      });
      // Fail closed: deny generation if database check fails (secure)
      return {
        canGenerate: false,
        reason: 'service_unavailable',
      };
    }

    if (!quotaData || (Array.isArray(quotaData) && quotaData.length === 0)) {
      log.error('[UserQuota] No generation context returned from RPC - denying generation for security');
      return {
        canGenerate: false,
        reason: 'service_unavailable',
      };
    }

    const context = Array.isArray(quotaData) ? quotaData[0] : quotaData;
    const allowed = Boolean(context.allowed);
    const billingStatus = typeof context.billing_status === 'string' ? context.billing_status : undefined;
    const remainingBefore =
      typeof context.recipes_remaining === 'number' ? Math.max(0, context.recipes_remaining) : undefined;
    const remainingAfterRequest =
      allowed && typeof remainingBefore === 'number'
        ? Math.max(0, remainingBefore - RECIPE_GENERATION_COST)
        : remainingBefore;
    const quotaResetTime = context.period_end ? new Date(context.period_end as string).getTime() : undefined;
    const rawReason = typeof context.reason === 'string' ? context.reason : undefined;
    const normalizedReason = allowed ? 'quota_available' : normalizeBlockReason(rawReason);

    log.info('[UserQuota] Quota check result', {
      allowed,
      rawReason,
      normalizedReason,
      billingStatus,
      recipesRemainingBefore: remainingBefore,
      recipesRemainingAfterRequest: remainingAfterRequest,
    });

    return {
      canGenerate: allowed,
      remainingRecipes: remainingAfterRequest,
      quotaResetTime,
      reason: normalizedReason,
      billingStatus,
      isOverQuota: Boolean(context.is_over_quota),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    log.error('[UserQuota] Unexpected error during quota check - denying generation for security', { error: message });
    // Fail closed: deny generation if unexpected errors occur
    return {
      canGenerate: false,
      reason: 'service_unavailable',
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

function normalizeBlockReason(
  rawReason?: string | null
): 'quota_exceeded' | 'billing_delinquent' | 'user_banned' | 'hard_cap_exceeded' | 'service_unavailable' | 'rate_limited' {
  if (!rawReason) {
    return 'quota_exceeded';
  }

  const normalized = rawReason.toLowerCase();
  switch (normalized) {
    case 'billing_delinquent':
      return 'billing_delinquent';
    case 'user_banned':
      return 'user_banned';
    case 'hard_cap_exceeded':
      return 'hard_cap_exceeded';
    case 'rate_limited':
      return 'rate_limited';
    case 'service_unavailable':
    case 'service_unavailable_error':
      return 'service_unavailable';
    case 'quota_exceeded':
    default:
      return 'quota_exceeded';
  }
}

/**
 * @deprecated - Server-side RPCs mutate entitlements. This stub logs unexpected usage.
 */
export async function unlockPremiumQuota(userId: string): Promise<void> {
  // Server-side RPCs now handle subscription mutations. Keep this stub to flag unexpected usage.
  log.warn('[UserQuota] unlockPremiumQuota is deprecated — entitlements are mutated server-side.', {
    userId,
    serverRpc: 'sync_superwall_subscription_status',
  });
  logTelemetry('premium_quota_unlock_deprecated_call', {
    user_id: userId,
  });
}

/**
 * @deprecated - Server-side RPCs mutate entitlements. This stub logs unexpected usage.
 */
export async function revertToFreeQuota(userId: string): Promise<void> {
  log.warn('[UserQuota] revertToFreeQuota is deprecated — entitlements are mutated server-side.', {
    userId,
    serverRpc: 'sync_superwall_subscription_status',
  });
  logTelemetry('premium_quota_downgrade_deprecated_call', {
    user_id: userId,
  });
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
      GENERATION_CONTEXT_RPC,
      {
        p_user_id: userId,
        p_feature: 'recipe_package',
        p_cost: 1,
      }
    );

    if (quotaError || !quotaData || (Array.isArray(quotaData) && quotaData.length === 0)) {
      log.error('[UserQuota] Error getting quota display info', {
        error: quotaError?.message,
        code: quotaError?.code,
      });
      return { isPro: false };
    }

    const result = Array.isArray(quotaData) ? quotaData[0] : quotaData;
    const remaining =
      typeof result.recipes_remaining === 'number' ? Math.max(0, result.recipes_remaining) : undefined;
    const recipesQuota =
      typeof result.recipes_quota === 'number' ? Math.max(0, result.recipes_quota) : undefined;

    // Check if pro from auth store
    const { isPro } = useAuthStore.getState();

    return {
      isPro,
      recipesRemaining: remaining,
      totalLimit: recipesQuota,
      nextResetTime: result.period_end ? new Date(result.period_end as string).getTime() : undefined,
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
        unlimited: usage.tier === 'pro',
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
