/**
 * Billing and subscription types for monetization
 */

import { UUID, Timestamp } from './database';

export type SubscriptionTier = 'free' | 'plus' | 'pro';
export type SubscriptionStatus = 'active' | 'past_due' | 'canceled' | 'trialing' | 'incomplete';
export type SubscriptionEvent = 'subscribed' | 'upgraded' | 'downgraded' | 'canceled' | 'renewed';
export type UsageEventType = 'recipe_generated' | 'image_generated' | 'image_regenerated';

// User entitlement record
export interface UserEntitlement {
  id: UUID;
  user_id: UUID;
  tier: SubscriptionTier;
  recipes_quota: number;
  images_quota: number;
  unlimited_images: boolean;
  subscription_id: string | null;
  subscription_status: SubscriptionStatus | null;
  current_period_start: Timestamp | null;
  current_period_end: Timestamp | null;
  cancel_at_period_end: boolean;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface UserEntitlementInsert extends Omit<UserEntitlement, 'id' | 'created_at' | 'updated_at'> {}
export interface UserEntitlementUpdate extends Partial<Omit<UserEntitlement, 'id' | 'user_id' | 'created_at' | 'updated_at'>> {}

// Usage log record
export interface UsageLog {
  id: UUID;
  user_id: UUID;
  event_type: UsageEventType;
  model_name: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  cost_usd: number | null;
  metadata: Record<string, any>;
  created_at: Timestamp;
}

export interface UsageLogInsert extends Omit<UsageLog, 'id' | 'created_at'> {}

// Subscription history record
export interface SubscriptionHistory {
  id: UUID;
  user_id: UUID;
  tier: SubscriptionTier;
  event: SubscriptionEvent;
  stripe_event_id: string | null;
  metadata: Record<string, any>;
  created_at: Timestamp;
}

export interface SubscriptionHistoryInsert extends Omit<SubscriptionHistory, 'id' | 'created_at'> {}

// Quota check result
export interface QuotaCheck {
  allowed: boolean;
  reason?: string;
  recipes_used: number;
  recipes_quota: number;
  images_used: number;
  images_quota: number;
}

// Current usage data
export interface UsageData {
  recipes_used: number;
  images_used: number;
  period_start: Timestamp;
  period_end: Timestamp;
}

// Tier configuration
export interface TierConfig {
  tier: SubscriptionTier;
  recipes_quota: number;
  images_quota: number;
  unlimited_images: boolean;
  display_name: string;
  price_monthly_usd: number;
}

// Stripe checkout session
export interface StripeCheckoutSession {
  url: string;
  session_id: string;
}

// Quota exceeded error
export class QuotaExceededError extends Error {
  public quotaCheck: QuotaCheck;

  constructor(reason: string, quotaCheck: QuotaCheck) {
    super(reason === 'recipe_quota_exceeded' 
      ? `You've reached your monthly limit of ${quotaCheck.recipes_quota} recipes. Upgrade to continue creating!`
      : `You've reached your monthly limit of ${quotaCheck.images_quota} images. Upgrade for more!`
    );
    this.name = 'QuotaExceededError';
    this.quotaCheck = quotaCheck;
  }
}

