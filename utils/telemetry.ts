/**
 * Telemetry & Analytics Event Logging
 * Centralized logging for key application events
 */

/**
 * Log telemetry event with optional metadata
 * Rule: analytics events are breadcrumbs only (not Sentry issues)
 */
export function logTelemetry(event: string, data?: Record<string, any>) {
  // Log to console in development
  if (__DEV__) {
    console.log(`[Telemetry] ${event}`, data);
  }

  try {
    const { addBreadcrumb } = require('@services/sentry');
    addBreadcrumb('telemetry', event, data);
  } catch (e) {
    // Fail silently if Sentry is not available
  }
}

/**
 * Log an error-worthy telemetry event
 * Rule: use this only for actionable failures (not user behavior)
 */
export function logErrorTelemetry(event: string, error?: Error, data?: Record<string, any>) {
  if (__DEV__) {
    console.warn(`[Telemetry Error] ${event}`, { error, ...data });
  }

  try {
    const { captureException, captureMessage } = require('@services/sentry');
    if (error) {
      captureException(error, { event, ...data });
      return;
    }
    captureMessage(event, 'error');
  } catch (e) {
    // Fail silently if Sentry is not available
  }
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
 * - paywall_shown_unlimited: Unlimited paywall was displayed
 * - upgrade_clicked_unlimited: User clicked upgrade to unlimited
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
 * Log image load performance events
 */
export function logImageLoadStart(imageUrl: string, context?: Record<string, any>) {
  logTelemetry('image_load_start', {
    imageUrl,
    context,
    timestamp: Date.now(),
  });
}

export function logImageLoadEnd(
  imageUrl: string,
  durationMs: number,
  cacheHitLikely: boolean,
  context?: Record<string, any>
) {
  logTelemetry('image_load_end', {
    imageUrl,
    durationMs,
    cacheHitLikely,
    context,
    timestamp: Date.now(),
  });
}

export function logImageLoadError(imageUrl: string, error: string, context?: Record<string, any>) {
  logTelemetry('image_load_error', {
    imageUrl,
    error,
    context,
    timestamp: Date.now(),
  });
}

/**
 * Log feed performance markers
 */
export function logFeedFirstPaint(durationMs: number, itemCount: number, context?: Record<string, any>) {
  logTelemetry('feed_first_paint', {
    durationMs,
    itemCount,
    context,
    timestamp: Date.now(),
  });
}

export function logFeedScrollJank(
  totalEvents: number,
  jankEvents: number,
  maxFrameMs: number,
  context?: Record<string, any>
) {
  logTelemetry('feed_scroll_jank', {
    totalEvents,
    jankEvents,
    maxFrameMs,
    context,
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
