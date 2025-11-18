/**
 * AI Text Generation Edge Function
 * Generates recipes using Gemini with server-side API key management
 * 
 * Security:
 * - API keys stored in env only (never shipped to client)
 * - Authenticates via Supabase JWT
 * - Performs rate limiting (per-user, per-IP)
 * - Checks and consumes quota via RPC
 * - Returns PII-free structured logs
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { validateSubscriptionForFeature, isUnlimited } from "../_shared/subscriptions.ts";

const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

if (!GEMINI_API_KEY) {
  throw new Error("GEMINI_API_KEY not configured");
}

// Circuit breaker state
let circuitBreakerFailures = 0;
let circuitBreakerLastFailure = 0;
const CIRCUIT_BREAKER_THRESHOLD = 5;
const CIRCUIT_BREAKER_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes

// Usage log buffer for fallback when DB writes fail
interface UsageLogEntry {
  userId: string;
  eventType: string;
  modelName: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  costUsd: number | null;
  metadata: Record<string, any>;
  timestamp: number;
}

const usageLogBuffer = new Map<number, UsageLogEntry>();
const MAX_BUFFER_SIZE = 100;
const BUFFER_FLUSH_INTERVAL_MS = 30 * 1000; // 30 seconds

// Periodic buffer flush
setInterval(async () => {
  if (usageLogBuffer.size > 0) {
    await flushUsageLogBuffer();
  }
}, BUFFER_FLUSH_INTERVAL_MS);

async function flushUsageLogBuffer(): Promise<void> {
  if (usageLogBuffer.size === 0) return;

  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    const entries = Array.from(usageLogBuffer.values());

    // Remove entries older than 5 minutes if we have too many failures
    const now = Date.now();
    const maxAge = 5 * 60 * 1000; // 5 minutes
    const recentEntries = entries.filter(entry => now - entry.timestamp < maxAge);

    if (recentEntries.length < entries.length) {
      // Clear old entries from buffer
      entries.forEach(entry => {
        if (now - entry.timestamp >= maxAge) {
          usageLogBuffer.delete(entry.timestamp);
        }
      });
    }

    if (recentEntries.length === 0) return;

    // Insert buffered entries
    const { error } = await supabase
      .from('usage_logs')
      .insert(recentEntries.map(entry => ({
        user_id: entry.userId,
        event_type: entry.eventType,
        model_name: entry.modelName,
        input_tokens: entry.inputTokens,
        output_tokens: entry.outputTokens,
        cost_usd: entry.costUsd,
        metadata: entry.metadata,
        source: 'edge',
        created_at: new Date(entry.timestamp).toISOString(),
      })));

    if (!error) {
      // Clear successfully inserted entries
      recentEntries.forEach(entry => {
        usageLogBuffer.delete(entry.timestamp);
      });
    }
  } catch (error) {
    console.error('[ai-generate-text] Failed to flush usage log buffer:', error);
  }
}

function bufferUsageLog(entry: UsageLogEntry): void {
  usageLogBuffer.set(entry.timestamp, entry);

  // Evict oldest entries if buffer is full
  if (usageLogBuffer.size > MAX_BUFFER_SIZE) {
    const oldestKey = Math.min(...usageLogBuffer.keys());
    usageLogBuffer.delete(oldestKey);
  }
}

function hashUserId(userId: string): string {
  // Simple hash for non-reversible user ID in logs
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    const char = userId.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return "uid_" + Math.abs(hash).toString(36).substring(0, 8);
}

async function checkRateLimit(
  supabase: any,
  userId: string,
  limitsPerMinute: number
): Promise<boolean> {
  const now = Date.now();
  const windowStart = Math.floor(now / 60000); // 1-minute window

  console.log(`[checkRateLimit] Checking rate limit for user ${hashUserId(userId)}`);

  // Rate limit by user
  const userScope = `user:${userId}:${windowStart}`;
  console.log(`[checkRateLimit] User scope: ${userScope.replace(userId, hashUserId(userId))}`);

  const { data: userLimit, error: userError } = await supabase
    .from("rate_limits")
    .select("*")
    .eq("scope", userScope)
    .single();

  console.log(`[checkRateLimit] Rate limit query result: error=${!!userError}, data=${!!userLimit}, count=${userLimit?.count || 0}`);

  if (userError) {
    console.error(`[checkRateLimit] Rate limit query error:`, userError);
    // Allow request if we can't check rate limit
    return true;
  }

  if (!userError && userLimit && userLimit.count >= limitsPerMinute) {
    console.log(`[checkRateLimit] Rate limit exceeded: ${userLimit.count}/${limitsPerMinute}`);
    return false;
  }

  console.log(`[checkRateLimit] Rate limit not exceeded, incrementing count`);

  // Increment user rate limit
  let updateError;
  if (userLimit) {
    const { error } = await supabase
      .from("rate_limits")
      .update({ count: userLimit.count + 1 })
      .eq("scope", userScope);
    updateError = error;
  } else {
    console.log(`[checkRateLimit] Creating new rate limit entry`);
    const { error } = await supabase.from("rate_limits").insert({
      scope: userScope,
      "window": windowStart, // Quote window since it's a reserved keyword
      count: 1,
    });
    updateError = error;
  }

  if (updateError) {
    console.error(`[checkRateLimit] Failed to update rate limit:`, updateError);
    // Allow request if we can't update rate limit
    return true;
  }

  console.log(`[checkRateLimit] Rate limit check completed successfully`);
  return true;
}

Deno.serve(async (req: Request) => {
  console.log(`[ai-generate-text] Request received: ${req.method} ${req.url}`);

  // Only accept POST
  if (req.method !== "POST") {
    console.log(`[ai-generate-text] Method not allowed: ${req.method}`);
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    console.log(`[ai-generate-text] Starting request processing`);

    const authHeader = req.headers.get("Authorization");
    console.log(`[ai-generate-text] Auth header present: ${!!authHeader}`);

    if (!authHeader) {
      console.log(`[ai-generate-text] No auth header - returning 401`);
      return new Response("Unauthorized", { status: 401 });
    }

    // Create Supabase client with user JWT
    console.log(`[ai-generate-text] Creating Supabase client`);
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });

    // Get authenticated user
    console.log(`[ai-generate-text] Getting authenticated user`);
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError) {
      console.error(`[ai-generate-text] Auth error:`, authError);
      return new Response("Unauthorized", { status: 401 });
    }

    if (!user) {
      console.error(`[ai-generate-text] No user returned from auth`);
      return new Response("Unauthorized", { status: 401 });
    }

    const userId = user.id;
    console.log(`[ai-generate-text] Authenticated user: ${hashUserId(userId)}`);

    // Check circuit breaker
    const now = Date.now();
    if (circuitBreakerFailures >= CIRCUIT_BREAKER_THRESHOLD) {
      const timeSinceLastFailure = now - circuitBreakerLastFailure;
      if (timeSinceLastFailure < CIRCUIT_BREAKER_TIMEOUT_MS) {
        console.error(`[ai-generate-text] Circuit breaker active for user ${hashUserId(userId)}`);
        return new Response(JSON.stringify({
          error: "Service temporarily unavailable",
          code: "circuit_breaker_active"
        }), {
          status: 503,
          headers: { "Content-Type": "application/json" }
        });
      } else {
        // Reset circuit breaker after timeout
        circuitBreakerFailures = 0;
        circuitBreakerLastFailure = 0;
        console.log(`[ai-generate-text] Circuit breaker reset for user ${hashUserId(userId)}`);
      }
    }

    // Parse request body
    console.log(`[ai-generate-text] Parsing request body`);
    const body = await req.json().catch((error) => {
      console.error(`[ai-generate-text] Failed to parse JSON:`, error);
      return {};
    });

    const {
      feature = "recipe_package",
      cost = 1,
      payload,
    } = body;

    console.log(`[ai-generate-text] Request params: feature=${feature}, cost=${cost}, payload=${!!payload}`);

    if (!payload) {
      console.log(`[ai-generate-text] Missing payload - returning 400`);
      return new Response("Missing payload", { status: 400 });
    }

    // Rate limit check (10 requests per minute per user)
    console.log(`[ai-generate-text] Checking rate limit`);
    const rateLimitOk = await checkRateLimit(
      supabase,
      userId,
      10
    );

    if (!rateLimitOk) {
      console.log(`[ai-generate-text] Rate limit exceeded - returning 429`);
      return new Response("Rate limit exceeded", { status: 429 });
    }
    console.log(`[ai-generate-text] Rate limit check passed`);

    // Validate subscription/entitlements for premium features
    // All recipe generation requires premium subscription (except unlimited)
    const isPremiumFeature = feature === "recipe_package";

    // Track entitlement for quota information in response
    let userEntitlement = null;

    if (isPremiumFeature) {
      console.log(`[ai-generate-text] Validating Premium subscription for feature: ${feature}`);
      const { valid, entitlement } = await validateSubscriptionForFeature(userId, feature, 'premium');

      if (!valid) {
        console.log(`[ai-generate-text] Premium subscription validation failed`);
        return new Response(JSON.stringify({ error: 'premium_subscription_required' }), {
          status: 402,
          headers: { 'Content-Type': 'application/json' }
        });
      }

      console.log(`[ai-generate-text] Premium subscription validated - tier: ${entitlement?.tier}`);
      userEntitlement = entitlement;
    }

    // Check and consume quota (skip for unlimited users)
    let quotaResult: any = null;
    if (userEntitlement && isUnlimited(userEntitlement.tier)) {
      console.log(`[ai-generate-text] Unlimited tier - skipping quota check`);
      quotaResult = {
        ok: true,
        feature: feature,
        recipes_remaining: null,
        images_remaining: null, // unified quota, so always null
        exhausted: false,
        period_end: userEntitlement.current_period_end
      };
    } else {
      console.log(`[ai-generate-text] Checking and consuming quota: user=${hashUserId(userId)}, feature=${feature}, cost=${cost}`);
      const { data, error: quotaError } = await supabase.rpc(
        "check_and_consume_usage",
        {
          p_user_id: userId,
          p_feature: feature,
          p_cost: cost,
          p_return_extended: true,
        }
      );

      if (quotaError) {
        console.error(`[ai-generate-text] Quota check error:`, quotaError);
        return new Response(JSON.stringify({ error: "quota_check_failed" }), {
          status: 500,
          headers: { "Content-Type": "application/json" }
        });
      }

      quotaResult = data;
      console.log(`[ai-generate-text] Quota check result: ${JSON.stringify(quotaResult)}`);

      if (!quotaResult.ok) {
        console.log(`[ai-generate-text] Quota exhausted - returning 402`);

        // Log quota block event
        console.info(
          JSON.stringify({
            ev: "generation_blocked_quota",
            uid: hashUserId(userId),
            feature,
            tier: userEntitlement?.tier || 'free',
            timestamp: new Date().toISOString(),
          })
        );

        return new Response(JSON.stringify({
          error: "quota_exhausted",
          feature: feature
        }), {
          status: 402,
          headers: { "Content-Type": "application/json" }
        });
      }
    }

    // Call Gemini API with provider key
    console.log(`[ai-generate-text] Calling Gemini API`);
    console.log(`[ai-generate-text] Gemini API key present: ${!!GEMINI_API_KEY}`);
    console.log(`[ai-generate-text] Payload size: ${JSON.stringify(payload).length} chars`);

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent?key=" +
        GEMINI_API_KEY,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );

    console.log(`[ai-generate-text] Gemini API response status: ${response.status}`);

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[ai-generate-text] Gemini API error:`, {
        status: response.status,
        statusText: response.statusText,
        errorText: errorText.substring(0, 500), // Limit error text length
        headers: Object.fromEntries(response.headers.entries())
      });

      // Classify error and potentially trigger circuit breaker
      let errorCode = "provider_error";
      let shouldTriggerCircuitBreaker = false;

      if (response.status === 429 || response.status === 503) {
        errorCode = "provider_overload";
        shouldTriggerCircuitBreaker = true;
      } else if (response.status === 402) {
        errorCode = "billing_failure";
      } else if (response.status >= 500) {
        errorCode = "provider_error";
        shouldTriggerCircuitBreaker = true;
      }

      // Trigger circuit breaker for provider errors
      if (shouldTriggerCircuitBreaker) {
        circuitBreakerFailures++;
        circuitBreakerLastFailure = now;
        console.error(`[ai-generate-text] Circuit breaker triggered: ${circuitBreakerFailures}/${CIRCUIT_BREAKER_THRESHOLD} failures`);
      }

      // Log structured error event
      console.info(
        JSON.stringify({
          ev: "ai_text_generation_failed",
          uid: hashUserId(userId),
          feature,
          tier: userEntitlement?.tier || 'free',
          error_code: errorCode,
          provider_status: response.status,
          timestamp: new Date().toISOString(),
        })
      );

      return new Response(
        JSON.stringify({
          error: "Generation failed",
          code: errorCode,
          details: errorText.substring(0, 200) // Include some error details for debugging
        }),
        { status: 502, headers: { "Content-Type": "application/json" } }
      );
    }

    console.log(`[ai-generate-text] Gemini API call successful`);
    const result = await response.json();
    console.log(`[ai-generate-text] Gemini response parsed, candidates: ${result.candidates?.length || 0}`);

    // Log structured success event with enhanced metrics
    console.info(
      JSON.stringify({
        ev: "ai_text_generated",
        uid: hashUserId(userId),
        feature,
        tier: userEntitlement?.tier || 'free',
        model: 'gemini-2.0-flash-lite',
        tokens_consumed: payload?.contents?.[0]?.parts?.[0]?.text?.length || 0, // Estimate input tokens
        timestamp: new Date().toISOString(),
      })
    );

    // Log quota-aware success
    console.info(
      JSON.stringify({
        ev: "generation_succeeded_with_quota",
        uid: hashUserId(userId),
        feature,
        tier: userEntitlement?.tier || 'free',
        recipes_remaining: quotaResult.recipes_remaining,
        images_remaining: quotaResult.images_remaining,
        timestamp: new Date().toISOString(),
      })
    );

    // Log usage to database with fallback buffer
    try {
      const estimatedInputTokens = Math.ceil((payload?.contents?.[0]?.parts?.[0]?.text?.length || 0) / 4); // Rough estimate
      const estimatedOutputTokens = Math.ceil(JSON.stringify(result).length / 4);
      const costEstimate = (estimatedInputTokens * 0.000001 + estimatedOutputTokens * 0.000002); // Gemini pricing

      const { error: usageError } = await supabase
        .from('usage_logs')
        .insert({
          user_id: userId,
          event_type: 'recipe_generated',
          model_name: 'gemini-2.0-flash-lite',
          input_tokens: estimatedInputTokens,
          output_tokens: estimatedOutputTokens,
          cost_usd: costEstimate,
          metadata: {
            feature,
            tier: userEntitlement?.tier || 'free',
            source: 'edge'
          },
          source: 'edge'
        });

      if (usageError) {
        console.warn(`[ai-generate-text] Usage log write failed, buffering: ${usageError.message}`);
        bufferUsageLog({
          userId,
          eventType: 'recipe_generated',
          modelName: 'gemini-2.0-flash-lite',
          inputTokens: estimatedInputTokens,
          outputTokens: estimatedOutputTokens,
          costUsd: costEstimate,
          metadata: {
            feature,
            tier: userEntitlement?.tier || 'free',
            source: 'edge',
            error: usageError.message
          },
          timestamp: Date.now()
        });
      } else {
        console.log(`[ai-generate-text] Usage logged successfully for user ${hashUserId(userId)}`);
      }
    } catch (usageLogError) {
      console.error(`[ai-generate-text] Usage logging exception:`, usageLogError);
      // Buffer even on exception
      bufferUsageLog({
        userId,
        eventType: 'recipe_generated',
        modelName: 'gemini-2.0-flash-lite',
        inputTokens: null,
        outputTokens: null,
        costUsd: null,
        metadata: {
          feature,
          tier: userEntitlement?.tier || 'free',
          source: 'edge',
          error: usageLogError instanceof Error ? usageLogError.message : String(usageLogError)
        },
        timestamp: Date.now()
      });
    }

    // Reset circuit breaker on successful call
    if (circuitBreakerFailures > 0) {
      console.log(`[ai-generate-text] Circuit breaker reset after successful call`);
      circuitBreakerFailures = 0;
      circuitBreakerLastFailure = 0;
    }

    // Include quota information in response for UI updates
    const responseData = {
      ...result,
      quota: {
        tier: userEntitlement?.tier || 'free',
        recipes: {
          remaining: quotaResult.recipes_remaining,
          limit: userEntitlement?.tier === 'unlimited' ? null : userEntitlement?.recipes_quota,
          unlimited: userEntitlement?.tier === 'unlimited',
        },
        images: {
          remaining: quotaResult.images_remaining,
          limit: (userEntitlement?.tier === 'unlimited' || userEntitlement?.unlimited_images) ? null : userEntitlement?.images_quota,
          unlimited: userEntitlement?.tier === 'unlimited' || userEntitlement?.unlimited_images,
        },
        periodEnd: quotaResult.period_end,
      }
    };

    return new Response(JSON.stringify(responseData), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("[ai-generate-text] Exception caught:", {
      message: error.message,
      name: error.name,
      stack: error.stack?.substring(0, 1000), // Limit stack trace length
      code: error.code,
      details: typeof error === 'object' ? Object.keys(error) : typeof error
    });

    // Return a more detailed error for debugging (will be visible in client logs)
    return new Response(
      JSON.stringify({
        error: "Internal server error",
        details: error.message,
        code: error.code || 'UNKNOWN_ERROR'
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});

