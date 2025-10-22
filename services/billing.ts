/**
 * Billing & Subscription Service
 * Handles entitlement fetching, quota checking, usage logging, and Stripe integration
 */

import { supabase } from './supabase';
import { logTelemetry } from '@utils/telemetry';
import type {
  UserEntitlement,
  UsageLog,
  UsageLogInsert,
  QuotaCheck,
  UsageData,
  TierConfig,
  SubscriptionTier,
  StripeCheckoutSession,
  SubscriptionHistoryInsert,
} from '@types/billing';

/**
 * Get user's entitlement record
 */
export async function getUserEntitlement(userId: string): Promise<{
  entitlement: UserEntitlement | null;
  error: Error | null;
}> {
  try {
    const { data, error } = await supabase
      .from('user_entitlements')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (error) {
      // If no entitlement exists, that's okay - will be created on first quota check
      if (error.code === 'PGRST116') {
        return { entitlement: null, error: null };
      }
      throw error;
    }

    return { entitlement: data, error: null };
  } catch (error) {
    console.error('[Billing] Failed to fetch entitlement:', error);
    return { entitlement: null, error: error as Error };
  }
}

/**
 * Check if user can generate recipe (quota check)
 * Also creates default entitlement if none exists
 */
export async function checkQuota(userId: string): Promise<{
  quotaCheck: QuotaCheck | null;
  error: Error | null;
}> {
  try {
    const { data, error } = await supabase
      .rpc('can_user_generate_recipe', { p_user_id: userId })
      .single();

    if (error) {
      // PGRST202 = function not found (migration 021 not applied)
      // TODO: Remove this fail-safe once migration 021 is guaranteed on all environments
      if (error.code === 'PGRST202') {
        console.warn('[Billing] Quota function missing (PGRST202). Returning fail-safe response. Apply migration 021_create_billing_functions.sql.');
        
        // Log telemetry for monitoring
        logTelemetry('quota_function_missing', { 
          function: 'can_user_generate_recipe',
          error_code: error.code 
        });
        
        // Return fail-safe: allow generation with high limits
        return { 
          quotaCheck: { 
            allowed: true, 
            reason: 'function_missing', 
            recipes_used: 0,
            recipes_quota: 999, 
            images_used: 0,
            images_quota: 999 
          }, 
          error: null 
        };
      }
      throw error;
    }

    if (data) {
      logTelemetry('billing_quota_check', {
        scope: 'recipe',
        allowed: data.allowed,
        reason: data.reason,
        recipesUsed: data.recipes_used,
        recipesQuota: data.recipes_quota,
        timestamp: Date.now(),
      });
    }

    return { quotaCheck: data, error: null };
  } catch (error) {
    console.error('[Billing] Failed to check quota:', error);
    return { quotaCheck: null, error: error as Error };
  }
}

/**
 * Check if user can generate image (separate quota)
 */
export async function checkImageQuota(userId: string): Promise<{
  allowed: boolean;
  reason?: string;
  images_used: number;
  images_quota: number;
  error: Error | null;
}> {
  try {
    const { data, error } = await supabase
      .rpc('can_user_generate_image', { p_user_id: userId })
      .single();

    if (error) {
      // PGRST202 = function not found (migration 021 not applied)
      // TODO: Remove this fail-safe once migration 021 is guaranteed on all environments
      if (error.code === 'PGRST202') {
        console.warn('[Billing] Image quota function missing (PGRST202). Returning fail-safe response. Apply migration 021_create_billing_functions.sql.');
        
        // Log telemetry for monitoring
        logTelemetry('quota_function_missing', { 
          function: 'can_user_generate_image',
          error_code: error.code 
        });
        
        // Return fail-safe: allow generation with high limits
        const failSafe = { 
          allowed: true,
          reason: 'function_missing',
          images_used: 0,
          images_quota: 999,
          error: null 
        };
        logTelemetry('billing_quota_check', {
          scope: 'image',
          allowed: true,
          reason: 'function_missing',
          imagesUsed: 0,
          imagesQuota: 999,
          timestamp: Date.now(),
        });
        return failSafe;
      }
      throw error;
    }

    if (data) {
      logTelemetry('billing_quota_check', {
        scope: 'image',
        allowed: data.allowed,
        reason: data.reason,
        recipesUsed: data.recipes_used ?? null,
        recipesQuota: data.recipes_quota ?? null,
        imagesUsed: data.images_used,
        imagesQuota: data.images_quota,
        timestamp: Date.now(),
      });
    }

    return { ...data, error: null };
  } catch (error) {
    console.error('[Billing] Failed to check image quota:', error);
    return { 
      allowed: false, 
      reason: 'check_failed',
      images_used: 0,
      images_quota: 0,
      error: error as Error 
    };
  }
}

/**
 * Get user's current usage for the billing period
 */
export async function getUserUsage(userId: string): Promise<{
  usage: UsageData | null;
  error: Error | null;
}> {
  try {
    const { data, error } = await supabase
      .rpc('get_user_current_usage', { p_user_id: userId })
      .single();

    if (error) {
      // PGRST202 = function not found (migration 021 not applied)
      // TODO: Remove this fail-safe once migration 021 is guaranteed on all environments
      if (error.code === 'PGRST202') {
        console.warn('[Billing] Usage function missing (PGRST202). Returning fail-safe response. Apply migration 021_create_billing_functions.sql.');
        
        // Log telemetry for monitoring
        logTelemetry('quota_function_missing', { 
          function: 'get_user_current_usage',
          error_code: error.code 
        });
        
        // Return fail-safe: zero usage
        const now = new Date();
        const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);
        
        return { 
          usage: {
            recipes_used: 0,
            images_used: 0,
            period_start: periodStart.toISOString(),
            period_end: periodEnd.toISOString()
          }, 
          error: null 
        };
      }
      throw error;
    }

    if (data) {
      logTelemetry('billing_usage_snapshot', {
        recipesUsed: data.recipes_used,
        imagesUsed: data.images_used,
        periodStart: data.period_start,
        periodEnd: data.period_end,
        timestamp: Date.now(),
      });
    }

    return { usage: data, error: null };
  } catch (error) {
    console.error('[Billing] Failed to fetch usage:', error);
    return { usage: null, error: error as Error };
  }
}

/**
 * Log usage event (recipe or image generation)
 */
export async function logUsage(
  userId: string,
  eventType: 'recipe_generated' | 'image_generated',
  metadata: {
    modelName?: string;
    inputTokens?: number;
    outputTokens?: number;
    costUsd?: number;
    [key: string]: any;
  }
): Promise<{ error: Error | null }> {
  try {
    const usageLog: UsageLogInsert = {
      user_id: userId,
      event_type: eventType,
      model_name: metadata.modelName || null,
      input_tokens: metadata.inputTokens || null,
      output_tokens: metadata.outputTokens || null,
      cost_usd: metadata.costUsd || null,
      metadata: metadata,
    };

    const { error } = await supabase
      .from('usage_logs')
      .insert([usageLog]);

    if (error) {
      throw error;
    }

    console.log(`[Billing] Logged ${eventType} for user ${userId}`);
    return { error: null };
  } catch (error) {
    console.error('[Billing] Failed to log usage:', error);
    return { error: error as Error };
  }
}

/**
 * Get tier configuration
 */
export async function getTierConfig(tier: SubscriptionTier): Promise<{
  config: TierConfig | null;
  error: Error | null;
}> {
  try {
    const { data, error } = await supabase
      .rpc('get_tier_config', { p_tier: tier })
      .single();

    if (error) {
      throw error;
    }

    return { config: data, error: null };
  } catch (error) {
    console.error('[Billing] Failed to fetch tier config:', error);
    return { config: null, error: error as Error };
  }
}

/**
 * Get all tier configurations for comparison
 */
export async function getAllTierConfigs(): Promise<{
  configs: TierConfig[];
  error: Error | null;
}> {
  try {
    const tiers: SubscriptionTier[] = ['free', 'plus', 'pro'];
    const configs: TierConfig[] = [];

    for (const tier of tiers) {
      const { config, error } = await getTierConfig(tier);
      if (error || !config) {
        throw new Error(`Failed to fetch ${tier} tier config`);
      }
      configs.push(config);
    }

    return { configs, error: null };
  } catch (error) {
    console.error('[Billing] Failed to fetch all tier configs:', error);
    return { configs: [], error: error as Error };
  }
}

/**
 * Create Stripe checkout session for subscription
 * Calls Supabase Edge Function that creates the Stripe session
 */
export async function createStripeCheckoutSession(
  userId: string,
  tier: SubscriptionTier,
  successUrl: string,
  cancelUrl: string
): Promise<{
  session: StripeCheckoutSession | null;
  error: Error | null;
}> {
  try {
    if (tier === 'free') {
      return {
        session: null,
        error: new Error('Cannot create checkout session for free tier'),
      };
    }

    // Call Supabase Edge Function
    const { data, error } = await supabase.functions.invoke('create-checkout', {
      body: {
        userId,
        tier,
        successUrl,
        cancelUrl,
      },
    });

    if (error) {
      console.error('[Billing] Edge function error:', error);
      throw new Error(error.message || 'Failed to create checkout session');
    }

    if (!data?.url) {
      throw new Error('No checkout URL returned');
    }

    console.log('[Billing] Created checkout session successfully');
    return {
      session: {
        url: data.url,
        session_id: data.session_id,
      },
      error: null,
    };
  } catch (error) {
    console.error('[Billing] Failed to create checkout session:', error);
    return { session: null, error: error as Error };
  }
}

/**
 * Create Stripe customer portal session for subscription management
 * Calls Supabase Edge Function that creates the portal session
 */
export async function createStripeCustomerPortal(
  userId: string,
  returnUrl: string
): Promise<{
  url: string | null;
  error: Error | null;
}> {
  try {
    // Call Supabase Edge Function
    const { data, error } = await supabase.functions.invoke('create-portal', {
      body: {
        userId,
        returnUrl,
      },
    });

    if (error) {
      console.error('[Billing] Edge function error:', error);
      throw new Error(error.message || 'Failed to create customer portal session');
    }

    if (!data?.url) {
      throw new Error('No portal URL returned');
    }

    console.log('[Billing] Created customer portal session successfully');
    return {
      url: data.url,
      error: null,
    };
  } catch (error) {
    console.error('[Billing] Failed to create customer portal:', error);
    return { url: null, error: error as Error };
  }
}

/**
 * Log subscription history event
 */
export async function logSubscriptionHistory(
  userId: string,
  tier: SubscriptionTier,
  event: 'subscribed' | 'upgraded' | 'downgraded' | 'canceled' | 'renewed',
  stripeEventId?: string,
  metadata?: Record<string, any>
): Promise<{ error: Error | null }> {
  try {
    const historyEntry: SubscriptionHistoryInsert = {
      user_id: userId,
      tier,
      event,
      stripe_event_id: stripeEventId || null,
      metadata: metadata || {},
    };

    const { error } = await supabase
      .from('subscription_history')
      .insert([historyEntry]);

    if (error) {
      throw error;
    }

    console.log(`[Billing] Logged subscription event: ${event} for user ${userId}`);
    return { error: null };
  } catch (error) {
    console.error('[Billing] Failed to log subscription history:', error);
    return { error: error as Error };
  }
}

/**
 * Calculate estimated cost for recipe generation
 * Based on Gemini pricing: ~$0.35/1M input tokens, ~$0.53/1M output tokens
 */
export function calculateRecipeCost(inputTokens: number, outputTokens: number): number {
  const INPUT_COST_PER_MILLION = 0.35;
  const OUTPUT_COST_PER_MILLION = 0.53;
  
  const inputCost = (inputTokens / 1_000_000) * INPUT_COST_PER_MILLION;
  const outputCost = (outputTokens / 1_000_000) * OUTPUT_COST_PER_MILLION;
  
  return inputCost + outputCost;
}

/**
 * Calculate estimated cost for image generation
 * Based on Flux1.1 Pro pricing: $0.04 per request
 */
export function calculateImageCost(): number {
  return 0.04;
}
