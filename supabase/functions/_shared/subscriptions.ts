/**
 * Shared subscription validation utilities for Edge Functions
 */

import { createClient } from 'jsr:@supabase/supabase-js@2';
import { logger } from './logger.ts';

// Initialize Supabase client
const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

export interface UserEntitlement {
  tier: 'free' | 'premium' | 'unlimited';
  recipes_quota: number;
  images_quota: number;
  unlimited_images?: boolean;
  subscription_status: string;
  current_period_end?: string;
}

/**
 * Get user entitlements from database
 */
export async function getUserEntitlement(userId: string): Promise<UserEntitlement | null> {
  try {
    const { data, error } = await supabase
      .from('user_entitlements')
      .select('tier, recipes_quota, images_quota, unlimited_images, subscription_status, current_period_end')
      .eq('user_id', userId)
      .single();

    if (error) {
      logger.error('Failed to fetch user entitlements', { userId, error: error.message });
      return null;
    }

    return data as UserEntitlement;
  } catch (error) {
    logger.error('Error fetching user entitlements', { userId, error });
    return null;
  }
}

/**
 * Check if user has required subscription tier
 */
export function hasRequiredTier(userTier: string, requiredTier: string): boolean {
  const tierHierarchy = { free: 0, premium: 1, unlimited: 2 };
  return tierHierarchy[userTier as keyof typeof tierHierarchy] >= tierHierarchy[requiredTier as keyof typeof tierHierarchy];
}

/**
 * Check if user can access Premium features
 */
export function canAccessPremiumFeatures(userTier: string): boolean {
  return hasRequiredTier(userTier, 'premium');
}

/**
 * Check if user has unlimited access
 */
export function isUnlimited(userTier: string): boolean {
  return userTier === 'unlimited';
}

/**
 * Validate subscription for feature access
 */
export async function validateSubscriptionForFeature(
  userId: string,
  feature: string,
  requiredTier: 'premium' | 'unlimited' = 'premium'
): Promise<{ valid: boolean; entitlement?: UserEntitlement }> {
  const entitlement = await getUserEntitlement(userId);

  if (!entitlement) {
    logger.warn('subscription_validation_failed', {
      userId,
      feature,
      reason: 'no_entitlement_found'
    });
    return { valid: false };
  }

  const valid = hasRequiredTier(entitlement.tier, requiredTier);

  if (!valid) {
    logger.warn('subscription_denied', {
      userId,
      feature,
      userTier: entitlement.tier,
      requiredTier
    });
  }

  return { valid, entitlement };
}
