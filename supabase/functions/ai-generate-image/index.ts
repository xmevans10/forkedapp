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

/**
 * usageLogBuffer temporarily stores edge usage events when direct inserts fail.
 * Entries are kept in FIFO order and use monotonic string keys so concurrent calls
 * never clobber each other even within the same millisecond.
 */
const usageLogBuffer = new Map<string, UsageLogEntry>();
const MAX_BUFFER_SIZE = 100;
const MAX_BUFFER_AGE_MS = 5 * 60 * 1000; // 5 minutes
const BUFFER_FLUSH_DELAY_MS = 30 * 1000; // 30 seconds

let usageLogSequence = 0;
let usageLogFlushTimer: number | undefined;
let usageLogFlushInProgress = false;
let usageLogSupabaseClient: ReturnType<typeof createClient> | null = null;

function getUsageLogClient() {
  if (!usageLogSupabaseClient) {
    usageLogSupabaseClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  }
  return usageLogSupabaseClient;
}

function scheduleUsageLogFlush(): void {
  if (usageLogFlushTimer !== undefined || usageLogBuffer.size === 0) {
    return;
  }

  usageLogFlushTimer = setTimeout(async () => {
    usageLogFlushTimer = undefined;
    if (usageLogFlushInProgress) {
      scheduleUsageLogFlush();
      return;
    }

    await flushUsageLogBuffer();
    if (usageLogBuffer.size > 0) {
      scheduleUsageLogFlush();
    }
  }, BUFFER_FLUSH_DELAY_MS) as unknown as number;
}

async function flushUsageLogBuffer(): Promise<void> {
  if (usageLogFlushInProgress || usageLogBuffer.size === 0) return;

  usageLogFlushInProgress = true;
  try {
    const supabase = getUsageLogClient();
    const entries = Array.from(usageLogBuffer.entries());

    const now = Date.now();
    const recentEntries = entries.filter(([, entry]) => now - entry.timestamp < MAX_BUFFER_AGE_MS);

    if (recentEntries.length < entries.length) {
      entries.forEach(([key, entry]) => {
        if (now - entry.timestamp >= MAX_BUFFER_AGE_MS) {
          usageLogBuffer.delete(key);
        }
      });
    }

    if (recentEntries.length === 0) return;

    const { error } = await supabase
      .from("usage_logs")
      .insert(
        recentEntries.map(([, entry]) => ({
          user_id: entry.userId,
          event_type: entry.eventType,
          model_name: entry.modelName,
          input_tokens: entry.inputTokens,
          output_tokens: entry.outputTokens,
          cost_usd: entry.costUsd,
          metadata: entry.metadata,
          source: "edge",
          created_at: new Date(entry.timestamp).toISOString(),
        }))
      );

    if (error) {
      console.error("[ai-generate-image] Failed to flush buffered usage logs:", error);
      return;
    }

    recentEntries.forEach(([key]) => {
      usageLogBuffer.delete(key);
    });
  } catch (error) {
    console.error("[ai-generate-image] Failed to flush usage log buffer:", error);
  } finally {
    usageLogFlushInProgress = false;
  }
}

function bufferUsageLog(entry: UsageLogEntry): void {
  const bufferKey = `${entry.timestamp}-${usageLogSequence++}`;
  usageLogBuffer.set(bufferKey, entry);

  if (usageLogBuffer.size > MAX_BUFFER_SIZE) {
    const oldestKey = usageLogBuffer.keys().next().value;
    if (oldestKey) {
      usageLogBuffer.delete(oldestKey);
    }
  }

  scheduleUsageLogFlush();
}

// Allowed image generation providers
const ALLOWED_PROVIDERS = ["flux"] as const;
const PROVIDER_COST_ESTIMATES_USD: Record<string, number> = {
  flux: 0.05,
};

// Standardized error response format
interface ErrorResponse {
  error: string;
  message?: string;
  feature?: string;
  details?: Record<string, unknown>;
}

function createErrorResponse(
  error: string,
  status: number,
  options?: { message?: string; feature?: string; details?: Record<string, unknown> }
): Response {
  const response: ErrorResponse = { error };
  if (options?.message) response.message = options.message;
  if (options?.feature) response.feature = options.feature;
  if (options?.details) response.details = options.details;

  return new Response(JSON.stringify(response), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

// Normalize payload for storage in job queue
function normalizeImagePayload(payload: any, provider: string) {
  if (!payload) return {};

  // Trim prompt for defense in depth (already trimmed at call site, but ensure it here too)
  const prompt = typeof payload.prompt === "string" ? payload.prompt.trim() : payload.prompt;

  const normalized: Record<string, unknown> = {
    prompt,
    width: payload.width || 1024,
    height: payload.height || 1024,
    output_format: payload.output_format || "jpeg",
    prompt_upsampling: payload.prompt_upsampling !== false,
    safety_tolerance: payload.safety_tolerance || 2,
  };

  // Remove any base64 data that might be in the payload to prevent queue bloat
  // Note: We don't include 'image' field in normalized payload even if present
  if (payload.image) {
    console.warn("[ai-generate-image] Stripping base64 image data from payload");
    // The image field is intentionally not included in the normalized object
  }

  return normalized;
}

function estimateImageJobCost(provider: string, payload: Record<string, unknown>): number {
  const baseCost = PROVIDER_COST_ESTIMATES_USD[provider as keyof typeof PROVIDER_COST_ESTIMATES_USD] ?? 0.05;
  const width = typeof payload.width === "number" ? payload.width : Number(payload.width) || 1024;
  const height = typeof payload.height === "number" ? payload.height : Number(payload.height) || 1024;
  const megapixels = Math.max(1, (width * height) / 1_000_000);
  const formatMultiplier = payload.output_format === "png" ? 1.1 : 1;
  return Number((baseCost * megapixels * formatMultiplier).toFixed(4));
}

async function checkRateLimit(
  userId: string,
  limitsPerMinute: number
): Promise<boolean> {
  const now = Date.now();
  // Rate limit windowing: divide time into 1-minute buckets
  // Each window is identified by floor(timestamp_ms / 60000)
  const windowStart = Math.floor(now / 60000);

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
    console.log(
      `[checkRateLimit] Rate limit exceeded: ${userLimit.count}/${limitsPerMinute}`
    );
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
    return createErrorResponse("method_not_allowed", 405, {
      message: "Only POST requests are allowed",
    });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return createErrorResponse("unauthorized", 401, {
        message: "Authorization header is required",
      });
    }

    // Create Supabase client with user JWT
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });

    // Get authenticated user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return createErrorResponse("unauthorized", 401, {
        message: "Invalid or expired authentication token",
      });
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

    // Validate provider
    if (provider && !ALLOWED_PROVIDERS.includes(provider as any)) {
      return createErrorResponse("invalid_provider", 400, {
        message: `Provider must be one of: ${ALLOWED_PROVIDERS.join(", ")}`,
        feature,
        details: { provided: provider, allowed: ALLOWED_PROVIDERS },
      });
    }

    if (!payload || typeof payload.prompt !== "string") {
      return createErrorResponse("missing_or_invalid_payload", 400, {
        message: "Payload is required and must include a prompt string",
        feature,
      });
    }

    const prompt = payload.prompt.trim();
    if (!prompt) {
      return createErrorResponse("missing_or_invalid_payload", 400, {
        message: "Prompt cannot be empty after trimming",
        feature,
      });
    }

    // Rate limit check (5 requests per minute per user for images)
    const rateLimitOk = await checkRateLimit(userId, 5);
    if (!rateLimitOk) {
      return createErrorResponse("rate_limit_exceeded", 429, {
        message: "Too many requests. Please try again later.",
        feature,
      });
    }

    // Validate subscription/entitlements for premium features
    const isPremiumFeature = feature === "recipe_package";
    let userEntitlement: any = null;

    if (isPremiumFeature) {
      const { valid, entitlement } = await validateSubscriptionForFeature(
        userId,
        feature,
        "pro"
      );
      if (!valid) {
        return createErrorResponse("pro_subscription_required", 402, {
          message: "Pro subscription is required for this feature",
          feature,
        });
      }
      userEntitlement = entitlement;
    }

    // Quota pre-check (don't consume yet - worker will consume after success)
    let generationContext: any = null;
    if (!userEntitlement || !isUnlimited(userEntitlement.tier)) {
      const { data: contextData, error: contextError } = await supabase.rpc(
        "get_user_generation_context",
        {
          p_user_id: userId,
          p_feature: feature,
          p_cost: cost,
        }
      );

      if (contextError || !contextData || contextData.length === 0) {
        console.error(`[ai-generate-image] Context check failed:`, contextError);
        return createErrorResponse("quota_verification_failed", 500, {
          message: "Failed to verify quota availability",
          feature,
          details: contextError ? { error: contextError.message } : undefined,
        });
      }

      generationContext = contextData[0];
      if (!generationContext.allowed) {
        // Log quota block event
        structuredLog("generation_blocked_quota", {
          uid: hashUserId(userId),
          feature,
          tier:
            generationContext.tier ||
            userEntitlement?.tier ||
            generationContext.tier_label ||
            "free",
          reason: generationContext.reason,
        });

        const statusCode =
          generationContext.reason === "billing_delinquent"
            ? 402
            : generationContext.reason === "user_banned"
            ? 403
            : generationContext.reason === "rate_limited"
            ? 429
            : 402;

        const errorCode = generationContext.reason || "quota_exhausted";
        const errorMessages: Record<string, string> = {
          billing_delinquent: "Billing issue. Please update your payment method.",
          user_banned: "Account access restricted.",
          rate_limited: "Rate limit exceeded. Please try again later.",
          quota_exhausted: "Quota exhausted. Please upgrade your plan or wait for quota reset.",
        };

        return createErrorResponse(errorCode, statusCode, {
          message: errorMessages[errorCode] || "Quota check failed",
          feature,
          details: {
            tier:
              generationContext.tier ||
              userEntitlement?.tier ||
              generationContext.tier_label ||
              "free",
          },
        });
      }
    }

    // Normalize payload for storage
    const normalizedPayload = normalizeImagePayload(
      { ...payload, prompt },
      provider
    );
    const costEstimateUsd = estimateImageJobCost(provider, normalizedPayload);

    // Create service-role client for job insertion
    const supabaseService = createClient(
      SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY
    );

    // Insert job into queue
    const { data: job, error: insertError } = await supabaseService
      .from("generation_jobs")
      .insert({
        user_id: userId,
        job_type: "image",
        prompt,
        options: {
          provider,
          ...normalizedPayload,
        },
        status: "pending",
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
      return createErrorResponse("job_enqueue_failed", 500, {
        message: "Failed to enqueue image generation job",
        feature,
        details: { error: insertError.message },
      });
    }

    console.log(
      `[ai-generate-image] Job enqueued successfully: ${job.id}`
    );

    // Log success event
    const tierForLogs =
      generationContext?.tier ||
      userEntitlement?.tier ||
      generationContext?.tier_label ||
      "free";

    structuredLog("image_generation_job_enqueued", {
      uid: hashUserId(userId),
      job_id: job.id,
      feature,
      provider,
      tier: tierForLogs,
    });

    // Log usage for analytics with buffering fallback
    try {
      const metadata = {
        feature,
        tier: tierForLogs,
        provider,
        job_id: job.id,
        width: normalizedPayload.width,
        height: normalizedPayload.height,
        output_format: normalizedPayload.output_format,
        prompt_upsampling: normalizedPayload.prompt_upsampling,
        safety_tolerance: normalizedPayload.safety_tolerance,
        source: "edge",
        status: "enqueued",
        cost_estimate_usd: costEstimateUsd,
      };

      const { error: usageError } = await supabaseService.from("usage_logs").insert({
        user_id: userId,
        event_type: "image_job_enqueued",
        model_name: provider,
        input_tokens: 0,
        output_tokens: 0,
        cost_usd: costEstimateUsd,
        metadata,
        source: "edge",
      });

      if (usageError) {
        console.warn(
          `[ai-generate-image] Usage log write failed, buffering: ${usageError.message}`
        );
        bufferUsageLog({
          userId,
          eventType: "image_job_enqueued",
          modelName: provider,
          inputTokens: 0,
          outputTokens: 0,
          costUsd: costEstimateUsd,
          metadata: { ...metadata, error: usageError.message },
          timestamp: Date.now(),
        });
      }
    } catch (usageLogError) {
      console.error(`[ai-generate-image] Usage logging exception:`, usageLogError);
      bufferUsageLog({
        userId,
        eventType: "image_job_enqueued",
        modelName: provider,
        inputTokens: 0,
        outputTokens: 0,
        costUsd: costEstimateUsd,
        metadata: {
          feature,
          tier: tierForLogs,
          provider,
          job_id: job.id,
          source: "edge",
          status: "enqueued",
          error: usageLogError instanceof Error ? usageLogError.message : String(usageLogError),
        },
        timestamp: Date.now(),
      });
    }

    await flushUsageLogBuffer();
    if (usageLogBuffer.size > 0) {
      scheduleUsageLogFlush();
    }

    // Trigger worker (optional - can also rely on cron)
    // For now, we'll rely on polling from the worker function

    return new Response(
      JSON.stringify({
        job_id: job.id,
        status: "pending",
        message: "Image generation job enqueued successfully",
      }),
      {
        status: 202, // Accepted
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    console.error("[ai-generate-image] Exception:", error);
    return createErrorResponse("internal_server_error", 500, {
      message: "An unexpected error occurred",
      details: { error: error.message },
    });
  }
});
