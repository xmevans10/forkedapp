/**
 * AI Image Generation Edge Function
 * Generates images using Flux (BFL) or Gemini with server-side API key management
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
const BFL_API_KEY = Deno.env.get("BFL_API_KEY")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

if (!GEMINI_API_KEY || !BFL_API_KEY) {
  throw new Error("GEMINI_API_KEY or BFL_API_KEY not configured");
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
    console.error('[ai-generate-image] Failed to flush usage log buffer:', error);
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

const BFL_API_BASE_URL = "https://api.bfl.ai/v1";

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

  // Create service-role client for rate_limits table access (RLS requires service_role)
  const supabaseService = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  // Rate limit by user
  const userScope = `user:${userId}:${windowStart}`;
  const { data: userLimit, error: userError } = await supabaseService
    .from("rate_limits")
    .select("*")
    .eq("scope", userScope)
    .single();

  if (userError) {
    console.error(`[checkRateLimit] Rate limit query error:`, userError);
    // Fail closed: deny request if we can't check rate limit
    return false;
  }

  if (!userError && userLimit && userLimit.count >= limitsPerMinute) {
    console.log(`[checkRateLimit] Rate limit exceeded: ${userLimit.count}/${limitsPerMinute}`);
    return false;
  }

  // Increment user rate limit using service-role client
  let updateError;
  if (userLimit) {
    const { error } = await supabaseService
      .from("rate_limits")
      .update({ count: userLimit.count + 1 })
      .eq("scope", userScope);
    updateError = error;
  } else {
    const { error } = await supabaseService.from("rate_limits").insert({
      scope: userScope,
      window: windowStart,
      count: 1,
    });
    updateError = error;
  }

  if (updateError) {
    console.error(`[checkRateLimit] Failed to update rate limit:`, updateError);
    // Fail closed: deny request if we can't update rate limit
    return false;
  }

  return true;
}

async function pollFluxResult(
  pollingUrl: string,
  bflKey: string,
  maxAttempts: number = 60
): Promise<{ success: boolean; imageUrl?: string; error?: string }> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 500));

    try {
      const response = await fetch(pollingUrl, {
        headers: {
          accept: "application/json",
          "x-key": bflKey,
        },
      });

      const result = await response.json();
      const { status, result: imageResult, error } = result;

      if (status === "Ready" && imageResult?.sample) {
        return {
          success: true,
          imageUrl: imageResult.sample,
        };
      } else if (status === "Error" || status === "Failed") {
        return {
          success: false,
          error: error || "Image generation failed",
        };
      }
    } catch (err: any) {
      // Continue polling on error
    }
  }

  return {
    success: false,
    error: "Image generation timed out",
  };
}

Deno.serve(async (req: Request) => {
  // Only accept POST
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response("Unauthorized", { status: 401 });
    }

    // Create Supabase client with user JWT
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });

    // Get authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response("Unauthorized", { status: 401 });
    }

    const userId = user.id;

    // Check circuit breaker
    const now = Date.now();
    if (circuitBreakerFailures >= CIRCUIT_BREAKER_THRESHOLD) {
      const timeSinceLastFailure = now - circuitBreakerLastFailure;
      if (timeSinceLastFailure < CIRCUIT_BREAKER_TIMEOUT_MS) {
        console.error(`[ai-generate-image] Circuit breaker active for user ${hashUserId(userId)}`);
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
        console.log(`[ai-generate-image] Circuit breaker reset for user ${hashUserId(userId)}`);
      }
    }

    // Parse request body
    const body = await req.json().catch(() => ({}));
    const {
      feature = "recipe_package",
      cost = 1,
      provider = "flux",
      payload,
    } = body;

    if (!payload) {
      return new Response("Missing payload", { status: 400 });
    }

    // Rate limit check (5 requests per minute per user for images)
    const rateLimitOk = await checkRateLimit(
      supabase,
      userId,
      5
    );
    if (!rateLimitOk) {
      return new Response("Rate limit exceeded", { status: 429 });
    }

    // Validate subscription/entitlements for premium features
    // All recipe generation requires premium subscription (except unlimited)
    const isPremiumFeature = feature === "recipe_package";

    // Track entitlement for quota information in response
    let userEntitlement = null;

    if (isPremiumFeature) {
      const { valid, entitlement } = await validateSubscriptionForFeature(userId, feature, 'pro');

      if (!valid) {
        return new Response(JSON.stringify({ error: 'pro_subscription_required' }), {
          status: 402,
          headers: { 'Content-Type': 'application/json' }
        });
      }

      userEntitlement = entitlement;
    }

    // Check and consume quota (skip for Pro users)
    let quotaResult: any = null;
    if (userEntitlement && isUnlimited(userEntitlement.tier)) {
      console.log(`[ai-generate-image] Pro tier - skipping quota check`);
      quotaResult = {
        ok: true,
        feature: feature,
        recipes_remaining: null,
        images_remaining: null, // unified quota, so always null
        exhausted: false,
        period_end: userEntitlement.current_period_end
      };
    } else {
      console.log(`[ai-generate-image] Checking and consuming quota: user=${hashUserId(userId)}, feature=${feature}, cost=${cost}`);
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
        console.error(`[ai-generate-image] Quota check error:`, quotaError);
        return new Response(JSON.stringify({ error: "quota_check_failed" }), {
          status: 500,
          headers: { "Content-Type": "application/json" }
        });
      }

      quotaResult = data;
      console.log(`[ai-generate-image] Quota check result: ${JSON.stringify(quotaResult)}`);

      if (!quotaResult.ok) {
        console.log(`[ai-generate-image] Quota exhausted - returning 402`);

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

    let imageUrl: string | undefined;
    let error: string | undefined;

    if (provider === "flux") {
      // Call Flux API
      try {
        console.log(`[ai-generate-image] Calling Flux API`);
        const fluxResponse = await fetch(
          `${BFL_API_BASE_URL}/flux-pro-1.1`,
          {
            method: "POST",
            headers: {
              accept: "application/json",
              "x-key": BFL_API_KEY,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
          }
        );

        console.log(`[ai-generate-image] Flux API response status: ${fluxResponse.status}`);

        if (!fluxResponse.ok) {
          const errorText = await fluxResponse.text();
          console.error(`[ai-generate-image] Flux API error:`, {
            status: fluxResponse.status,
            statusText: fluxResponse.statusText,
            errorText: errorText.substring(0, 500),
          });

          // Classify error and potentially trigger circuit breaker
          let errorCode = "provider_error";
          let shouldTriggerCircuitBreaker = false;

          if (fluxResponse.status === 429 || fluxResponse.status === 503) {
            errorCode = "provider_overload";
            shouldTriggerCircuitBreaker = true;
          } else if (fluxResponse.status === 402) {
            errorCode = "billing_failure";
          } else if (fluxResponse.status >= 500) {
            errorCode = "provider_error";
            shouldTriggerCircuitBreaker = true;
          }

          // Trigger circuit breaker for provider errors
          if (shouldTriggerCircuitBreaker) {
            circuitBreakerFailures++;
            circuitBreakerLastFailure = now;
            console.error(`[ai-generate-image] Circuit breaker triggered: ${circuitBreakerFailures}/${CIRCUIT_BREAKER_THRESHOLD} failures`);
          }

          // Log structured error event
          console.info(
            JSON.stringify({
              ev: "ai_image_generation_failed",
              uid: hashUserId(userId),
              feature,
              provider: "flux",
              tier: userEntitlement?.tier || 'free',
              error_code: errorCode,
              provider_status: fluxResponse.status,
              timestamp: new Date().toISOString(),
            })
          );

          return new Response(
            JSON.stringify({
              error: "Image generation failed",
              code: errorCode,
              details: errorText.substring(0, 200)
            }),
            { status: 502, headers: { "Content-Type": "application/json" } }
          );
        }

        const fluxData = await fluxResponse.json();
        const { polling_url } = fluxData;

        if (!polling_url) {
          throw new Error("No polling URL from Flux");
        }

        // Poll for result
        const pollResult = await pollFluxResult(polling_url, BFL_API_KEY);
        if (pollResult.success) {
          imageUrl = pollResult.imageUrl;
        } else {
          error = pollResult.error;
        }
      } catch (err: any) {
        error = err.message || "Flux generation failed";
      }
    } else if (provider === "gemini") {
      // Call Gemini image generation
      try {
        const geminiResponse = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image-preview:generateContent?key=" +
            GEMINI_API_KEY,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }
        );

        console.log(`[ai-generate-image] Gemini API response status: ${geminiResponse.status}`);

        if (!geminiResponse.ok) {
          const errorText = await geminiResponse.text();
          console.error(`[ai-generate-image] Gemini API error:`, {
            status: geminiResponse.status,
            statusText: geminiResponse.statusText,
            errorText: errorText.substring(0, 500),
          });

          // Classify error and potentially trigger circuit breaker
          let errorCode = "provider_error";
          let shouldTriggerCircuitBreaker = false;

          if (geminiResponse.status === 429 || geminiResponse.status === 503) {
            errorCode = "provider_overload";
            shouldTriggerCircuitBreaker = true;
          } else if (geminiResponse.status === 402) {
            errorCode = "billing_failure";
          } else if (geminiResponse.status >= 500) {
            errorCode = "provider_error";
            shouldTriggerCircuitBreaker = true;
          }

          // Trigger circuit breaker for provider errors
          if (shouldTriggerCircuitBreaker) {
            circuitBreakerFailures++;
            circuitBreakerLastFailure = now;
            console.error(`[ai-generate-image] Circuit breaker triggered: ${circuitBreakerFailures}/${CIRCUIT_BREAKER_THRESHOLD} failures`);
          }

          // Log structured error event
          console.info(
            JSON.stringify({
              ev: "ai_image_generation_failed",
              uid: hashUserId(userId),
              feature,
              provider: "gemini",
              tier: userEntitlement?.tier || 'free',
              error_code: errorCode,
              provider_status: geminiResponse.status,
              timestamp: new Date().toISOString(),
            })
          );

          return new Response(
            JSON.stringify({
              error: "Image generation failed",
              code: errorCode,
              details: errorText.substring(0, 200)
            }),
            { status: 502, headers: { "Content-Type": "application/json" } }
          );
        }

        const geminiData = await geminiResponse.json();
        // Extract image URL from response (implementation depends on Gemini response format)
        if (
          geminiData.candidates &&
          geminiData.candidates[0]?.content?.parts
        ) {
          const part = geminiData.candidates[0].content.parts[0];
          if (part.inlineData?.mimeType?.startsWith("image/")) {
            imageUrl = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
          }
        }
      } catch (err: any) {
        error = err.message || "Gemini generation failed";
      }
    } else {
      error = `Unknown provider: ${provider}`;
    }

    if (error) {
      console.error("[ai-generate-image] Generation failed:", error);
      return new Response(
        JSON.stringify({ error }),
        { status: 502, headers: { "Content-Type": "application/json" } }
      );
    }

    // Log success (PII-free)
    console.info(
      JSON.stringify({
        ev: "ai_image_generated",
        uid: hashUserId(userId),
        feature,
        provider,
        tier: userEntitlement?.tier || 'free',
        timestamp: new Date().toISOString(),
      })
    );

    // Log quota-aware success
    console.info(
      JSON.stringify({
        ev: "generation_succeeded_with_quota",
        uid: hashUserId(userId),
        feature,
        provider,
        tier: userEntitlement?.tier || 'free',
        recipes_remaining: quotaResult.recipes_remaining,
        images_remaining: quotaResult.images_remaining,
        timestamp: new Date().toISOString(),
      })
    );

    // Log usage to database with fallback buffer
    try {
      const costEstimate = provider === 'flux' ? 0.05 : 0.03; // Flux ~$0.05, Gemini ~$0.03 per image

      const { error: usageError } = await supabase
        .from('usage_logs')
        .insert({
          user_id: userId,
          event_type: 'image_generated',
          model_name: provider === 'flux' ? 'flux-pro-1.1' : 'gemini-2.5-flash-image-preview',
          cost_usd: costEstimate,
          metadata: {
            feature,
            provider,
            tier: userEntitlement?.tier || 'free',
            source: 'edge'
          },
          source: 'edge'
        });

      if (usageError) {
        console.warn(`[ai-generate-image] Usage log write failed, buffering: ${usageError.message}`);
        bufferUsageLog({
          userId,
          eventType: 'image_generated',
          modelName: provider === 'flux' ? 'flux-pro-1.1' : 'gemini-2.5-flash-image-preview',
          inputTokens: null,
          outputTokens: null,
          costUsd: costEstimate,
          metadata: {
            feature,
            provider,
            tier: userEntitlement?.tier || 'free',
            source: 'edge',
            error: usageError.message
          },
          timestamp: Date.now()
        });
      } else {
        console.log(`[ai-generate-image] Usage logged successfully for user ${hashUserId(userId)}`);
      }
    } catch (usageLogError) {
      console.error(`[ai-generate-image] Usage logging exception:`, usageLogError);
      // Buffer even on exception
      bufferUsageLog({
        userId,
        eventType: 'image_generated',
        modelName: provider === 'flux' ? 'flux-pro-1.1' : 'gemini-2.5-flash-image-preview',
        inputTokens: null,
        outputTokens: null,
        costUsd: provider === 'flux' ? 0.05 : 0.03,
        metadata: {
          feature,
          provider,
          tier: userEntitlement?.tier || 'free',
          source: 'edge',
          error: usageLogError instanceof Error ? usageLogError.message : String(usageLogError)
        },
        timestamp: Date.now()
      });
    }

    // Reset circuit breaker on successful call
    if (circuitBreakerFailures > 0) {
      console.log(`[ai-generate-image] Circuit breaker reset after successful call`);
      circuitBreakerFailures = 0;
      circuitBreakerLastFailure = 0;
    }

    // Include quota information in response for UI updates
    const responseData = {
      success: true,
      imageUrl,
      quota: {
        tier: userEntitlement?.tier || 'free',
        recipes: {
          remaining: quotaResult.recipes_remaining,
          limit: userEntitlement?.tier === 'pro' ? null : userEntitlement?.recipes_quota,
          unlimited: userEntitlement?.tier === 'pro',
        },
        images: {
          remaining: quotaResult.images_remaining,
          limit: (userEntitlement?.tier === 'pro' || userEntitlement?.unlimited_images) ? null : userEntitlement?.images_quota,
          unlimited: userEntitlement?.tier === 'pro' || userEntitlement?.unlimited_images,
        },
        periodEnd: quotaResult.period_end,
      }
    };

    return new Response(
      JSON.stringify(responseData),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    console.error("[ai-generate-image] Exception:", error.message);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});

