/**
 * Telemetry & Analytics Event Logging
 * Centralized logging for key application events
 */

import { log } from '@lib/logger';
import { supabase } from '@services/supabase';
import { PostHog } from 'posthog-react-native';

type TelemetryData = Record<string, any> | undefined;

// Warning suppression to prevent log spam from repeated errors
const warningSuppression = new Map<string, number>();
const SUPPRESS_DURATION_MS = 5 * 60 * 1000; // 5 minutes

function shouldSuppressWarning(key: string): boolean {
  const lastLogged = warningSuppression.get(key);
  if (!lastLogged) return false;
  return Date.now() - lastLogged < SUPPRESS_DURATION_MS;
}

function logWarningOnce(key: string, message: string, fields?: Record<string, unknown>): void {
  if (shouldSuppressWarning(key)) return;
  warningSuppression.set(key, Date.now());
  log.warn(message, fields);
}

function extractUserId(data: TelemetryData): string | undefined {
  if (!data) return undefined;
  const userId = data.userId ?? data.user_id;
  return typeof userId === 'string' && userId.length > 0 ? userId : undefined;
}

async function persistTelemetry(event: string, data: TelemetryData): Promise<void> {
  try {
    if (!supabase || typeof supabase.from !== 'function') {
      return;
    }

    const payload: Record<string, any> = {
      event_type: event,
      event_data: data ?? null,
    };

    const userId = extractUserId(data);
    if (userId) {
      payload.user_id = userId;
    }

    const { error } = await supabase.from('analytics_events').insert(payload);
    if (error) {
      // Suppress repeated warnings for the same error code
      const warningKey = `analytics_insert_${error.code || 'unknown'}`;
      logWarningOnce(warningKey, 'Supabase analytics insert failed', { 
        event, 
        error: error.message, 
        errorCode: error.code 
      });
    }
  } catch (err) {
    // Suppress repeated warnings for persistence failures
    const warningKey = 'analytics_persist_failure';
    logWarningOnce(warningKey, 'Failed to persist analytics event', { 
      error: err instanceof Error ? err.message : String(err),
      event 
    });
  }
}

/**
 * Helper to get PostHog instance (works outside React context)
 */
function getPostHogInstance(): PostHog | null {
  try {
    const posthog = PostHog.getInstance?.();
    return posthog || null;
  } catch (error) {
    return null;
  }
}

/**
 * Log telemetry event with optional metadata
 * Sends to PostHog, Sentry, and Supabase analytics
 */
export function logTelemetry(event: string, data?: Record<string, any>) {
  // Log to console in development
  if (__DEV__) {
    console.log(`[Telemetry] ${event}`, data);
  }

  // Send to PostHog
  try {
    const posthog = getPostHogInstance();
    if (posthog) {
      posthog.capture(event, data || {});
    }
  } catch (e) {
    // Fail silently if PostHog is not available
  }

  // Add Sentry breadcrumb for context on actual errors (don't create issues for telemetry)
  try {
    const { addBreadcrumb } = require('@services/sentry');
    addBreadcrumb('telemetry', event, data);
  } catch (e) {
    // Fail silently if Sentry is not available
  }

  // Best-effort persistence to Supabase analytics events
  void persistTelemetry(event, data);
}

/**
 * Telemetry Events (for reference)
 * 
 * - recipe_malformed_seen: Malformed recipe detected in UI
 * - legacy_visual_call_blocked: Deprecated function called
 * - counts_mismatch_detected: Count discrepancy between sources
 * - draft_backfilled_to_db: Local draft successfully synced to DB
 * - recipe_quarantined: Recipe failed validation and was quarantined
 * - app_error_boundary_caught: Error boundary caught an error
 * - migration_started: Background migration initiated
 * - migration_completed: Background migration finished
 * - auth_oauth_success / auth_oauth_error: OAuth flow outcomes
 * - password_reset_request / password_reset_error / password_reset_complete: Password reset lifecycle
 * - account_delete_requested / account_delete_completed: Account removal attempts
 * - ai_request_success: AI API request succeeded (Gemini/Flux)
 * - ai_request_error: AI API request failed (Gemini/Flux)
 * - gemini_quota_failure: Quota/429 error from Gemini (text generation)
 * - gemini_auto_disabled: Image generation auto-disabled due to quota
 * - gemini_auto_recovery_attempt: Auto-recovery attempted after cooldown
 * - gemini_quota_manual_reset: Manual quota state reset
 * - gemini_force_enabled: Force enabled image generation
 * - image_generation_skipped: Image generation skipped (quota or disabled)
 * - manual_recipe_started / manual_recipe_created / manual_recipe_synced
 * - remix_started / remix_completed / remix_failed
 * - push_notification_sent: Push notification sent successfully
 * - push_notification_failed: Push notification delivery failed
 * - push_notification_permission_requested: User prompted for push permission
 * - push_notification_permission_granted: User granted push permission
 * - push_notification_permission_denied: User denied push permission
 * - push_notification_opened: User opened app via push notification
 * - usage_status_viewed: User viewed their usage status
 * - paywall_viewed: Paywall screen opened
 * - paywall_purchase_initiated: Paywall purchase started
 * - paywall_purchase_completed: Paywall purchase completed
 * - paywall_dismissed: Paywall dismissed without purchase
 * - iap_purchase_initiated: IAP purchase started
 * - iap_purchase_success: IAP purchase completed successfully
 * - iap_purchase_cancelled: IAP purchase cancelled by user
 * - iap_restore_initiated: Restore purchases started
 * - iap_restore_completed: Restore purchases completed
 * - iap_restore_no_purchases: Restore found no valid purchases
 * - generation_blocked_quota: Generation was blocked due to quota limits
 * - generation_succeeded_with_quota: Generation succeeded and returned quota info
 */

/**
 * Log push notification analytics events
 */
export function logPushNotificationEvent(
  event: 'sent' | 'failed' | 'permission_requested' | 'permission_granted' | 'permission_denied' | 'opened',
  data?: {
    userId?: string;
    notificationType?: string;
    tokenCount?: number;
    successfulCount?: number;
    failedCount?: number;
    errorMessage?: string;
    permissionStatus?: string;
  }
) {
  const eventName = `push_notification_${event}`;
  logTelemetry(eventName, data);
}

/**
 * Log push notification delivery metrics
 */
export function logPushNotificationDelivery(
  userId: string,
  notificationType: string,
  successful: number,
  failed: number,
  totalTokens: number
) {
  logPushNotificationEvent('sent', {
    userId,
    notificationType,
    successfulCount: successful,
    failedCount: failed,
    tokenCount: totalTokens,
  });

  if (failed > 0) {
    logPushNotificationEvent('failed', {
      userId,
      notificationType,
      failedCount: failed,
      tokenCount: totalTokens,
    });
  }
}

/**
 * Log push notification permission events
 */
export function logPushNotificationPermission(status: 'requested' | 'granted' | 'denied', userId?: string) {
  logPushNotificationEvent(`permission_${status}`, {
    userId,
    permissionStatus: status,
  });
}

/**
 * Log an AI API request with detailed metrics (provider-agnostic)
 */
export function logAIRequest(
  provider: 'gemini' | 'flux',
  modelType: 'text' | 'image',
  modelName: string,
  startTime: number,
  success: boolean,
  errorType?: string,
  errorMessage?: string
) {
  const latency = Date.now() - startTime;
  const event = success ? 'ai_request_success' : 'ai_request_error';

  logTelemetry(event, {
    provider,
    modelType,
    modelName,
    latency,
    success,
    errorType,
    errorMessage,
  });
}

/**
 * @deprecated Use logAIRequest instead
 * Legacy Gemini-specific logging function
 */
export function logGeminiRequest(
  modelType: 'text' | 'image',
  modelName: string,
  startTime: number,
  success: boolean,
  errorType?: string,
  errorMessage?: string
) {
  return logAIRequest('gemini', modelType, modelName, startTime, success, errorType, errorMessage);
}

/**
 * Log a quota failure with auto-disable context
 */
export function logQuotaFailure(
  modelType: 'text' | 'image',
  modelName: string,
  autoDisableTriggered: boolean
) {
  logTelemetry('gemini_quota_failure', {
    modelType,
    modelName,
    autoDisableTriggered,
    timestamp: Date.now(),
  });
}

/**
 * Log when image generation is skipped
 */
export function logImageGenerationSkipped(reason: string, nextRetryTime?: number) {
  logTelemetry('image_generation_skipped', {
    reason,
    nextRetryTime,
    timestamp: Date.now(),
  });
}

/**
 * Log image retry events (Phase 2: Graceful Missing Info)
 */
export function logImageRetryClicked(recipeId: string, reason?: string) {
  logTelemetry('recipe_image_retry_clicked', {
    recipeId,
    reason,
    timestamp: Date.now(),
  });
}

export function logImageRetrySuccess(recipeId: string, latency: number) {
  logTelemetry('recipe_image_retry_success', {
    recipeId,
    latency,
    timestamp: Date.now(),
  });
}

export function logImageRetryFailed(recipeId: string, error: string, latency: number) {
  logTelemetry('recipe_image_retry_failed', {
    recipeId,
    error,
    latency,
    timestamp: Date.now(),
  });
}

/**
 * Log recipe generation with cost tracking
 * Captures token usage and estimated cost for billing analytics
 */
export function logRecipeGeneration(
  userId: string,
  modelName: string,
  tokens: { input: number; output: number },
  costUsd: number
) {
  logTelemetry('recipe_generated_with_cost', {
    userId,
    modelName,
    inputTokens: tokens.input,
    outputTokens: tokens.output,
    totalTokens: tokens.input + tokens.output,
    costUsd,
    timestamp: Date.now(),
  });
}

/**
 * Log image generation with cost tracking
 * Captures model used and estimated cost for billing analytics
 */
export function logImageGeneration(
  userId: string,
  modelName: string,
  costUsd: number,
  success: boolean
) {
  logTelemetry('image_generated_with_cost', {
    userId,
    modelName,
    costUsd,
    success,
    timestamp: Date.now(),
  });
}

/**
 * Log when quota limit is hit (for monetization analytics)
 */
export function logQuotaLimitHit(
  userId: string,
  quotaType: 'recipe' | 'image',
  tier: string,
  used: number,
  limit: number
) {
  logTelemetry('quota_limit_hit', {
    userId,
    quotaType,
    tier,
    used,
    limit,
    timestamp: Date.now(),
  });
}

/**
 * Log subscription tier change
 */
export function logSubscriptionEvent(
  userId: string,
  event: 'subscribed' | 'upgraded' | 'downgraded' | 'canceled' | 'renewed',
  fromTier: string | null,
  toTier: string
) {
  logTelemetry('subscription_event', {
    userId,
    event,
    fromTier,
    toTier,
    timestamp: Date.now(),
  });
}

/**
 * Log Flux prompt sent to BFL API for debugging and prompt engineering
 */
export function logFluxPromptSent(
  recipeTitle: string,
  prompt: string,
  modelParams: {
    width?: number;
    height?: number;
    prompt_upsampling?: boolean;
    safety_tolerance?: number;
    output_format?: string;
    userId?: string;
    recipeId?: string;
  }
) {
  logTelemetry('flux_prompt_sent', {
    recipeTitle,
    prompt,
    promptLength: prompt.length,
    modelParams,
    timestamp: Date.now(),
  });
}
