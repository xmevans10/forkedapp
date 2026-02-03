/**
 * AI Image Generation Edge Function - Job Queue Shim
 * Enqueues image generation jobs for async processing by worker
 *
 * Security:
 * - Authenticates via Supabase JWT
 * - Performs rate limiting (per-user)
 * - Validates subscriptions and quota pre-checks
 * - Returns job_id for client polling
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { validateSubscriptionForFeature, isUnlimited } from "../_shared/subscriptions.ts";
import { structuredLog, hashUserId } from "../_shared/logger.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

// Normalize payload for storage in job queue
function normalizeImagePayload(payload: any, provider: string) {
  if (!payload) return {};

  const normalized: any = {
    prompt: payload.prompt,
    width: payload.width || 1024,
    height: payload.height || 1024,
    output_format: payload.output_format || 'jpeg',
    prompt_upsampling: payload.prompt_upsampling !== false,
    safety_tolerance: payload.safety_tolerance || 2,
  };

  // Remove any base64 data that might be in the payload to prevent queue bloat
  if (payload.image) {
    console.warn('[ai-generate-image] Stripping base64 image data from payload');
    // Keep only essential image metadata, not the actual data
  }

  return normalized;
}
  if (usageLogBuffer.size > 0) {
    await flushUsageLogBuffer();
  }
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
    console.log(`[ai-generate-image] Authenticated user: ${hashUserId(userId)}`);

    // Parse request body
    const body = await req.json().catch(() => ({}));
    const {
      feature = "recipe_package",
      cost = 1,
      provider = "flux",
      payload,
    } = body;

    if (!payload || !payload.prompt) {
      return new Response(JSON.stringify({ error: 'Missing or invalid payload' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // Rate limit check (5 requests per minute per user for images)
    const rateLimitOk = await checkRateLimit(supabase, userId, 5);
    if (!rateLimitOk) {
      return new Response(JSON.stringify({ error: 'Rate limit exceeded' }), {
        status: 429,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // Validate subscription/entitlements for premium features
    const isPremiumFeature = feature === "recipe_package";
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

    // Quota pre-check (don't consume yet - worker will consume after success)
    if (!userEntitlement || !isUnlimited(userEntitlement.tier)) {
      const { data: contextData, error: contextError } = await supabase.rpc('get_user_generation_context', {
        p_user_id: userId,
        p_feature: feature,
        p_cost: cost,
      });

      if (contextError || !contextData || contextData.length === 0) {
        console.error(`[ai-generate-image] Context check failed:`, contextError);
        return new Response(JSON.stringify({ error: 'Failed to verify quota' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' }
        });
      }

      const context = contextData[0];
      if (!context.allowed) {
        // Log quota block event
        structuredLog('generation_blocked_quota', {
          uid: hashUserId(userId),
          feature,
          tier: userEntitlement?.tier || 'free',
        });

        return new Response(JSON.stringify({
          error: context.reason || 'quota_exhausted',
          feature: feature
        }), {
          status: context.reason === 'billing_delinquent' ? 402 :
                 context.reason === 'user_banned' ? 403 : 402,
          headers: { 'Content-Type': 'application/json' }
        });
      }
    }

    // Normalize payload for storage
    const normalizedPayload = normalizeImagePayload(payload, provider);

    // Create service-role client for job insertion
    const supabaseService = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Insert job into queue
    const { data: job, error: insertError } = await supabaseService
      .from('generation_jobs')
      .insert({
        user_id: userId,
        job_type: 'image',
        prompt: payload.prompt.trim(),
        options: {
          provider,
          ...normalizedPayload,
        },
        status: 'pending',
        metadata: {
          feature,
          cost,
          provider,
          enqueued_at: new Date().toISOString(),
        },
      })
      .select()
      .single();

    if (insertError) {
      console.error(`[ai-generate-image] Job insert error:`, insertError);
      return new Response(JSON.stringify({ error: 'Failed to enqueue job' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    console.log(`[ai-generate-image] Job enqueued successfully: ${job.id}`);

    // Log success event
    structuredLog('image_generation_job_enqueued', {
      uid: hashUserId(userId),
      job_id: job.id,
      feature,
      provider,
      tier: userEntitlement?.tier || 'free',
    });

    // Trigger worker (optional - can also rely on cron)
    // For now, we'll rely on polling from the worker function

    return new Response(JSON.stringify({
      job_id: job.id,
      status: 'pending',
      message: 'Image generation job enqueued successfully',
    }), {
      status: 202, // Accepted
      headers: { 'Content-Type': 'application/json' },
    });

  } catch (error: any) {
    console.error("[ai-generate-image] Exception:", error);
    return new Response(JSON.stringify({
      error: "Internal server error",
      details: error.message,
    }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
});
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

