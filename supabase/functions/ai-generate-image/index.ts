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
import { getUserEntitlement, isUnlimited } from "../_shared/subscriptions.ts";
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
      timezone_offset_minutes = 0,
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

    // Track entitlement for quota info (free tier allowed)
    const userEntitlement = await getUserEntitlement(userId);

    // Quota pre-check (don't consume yet - worker will consume after success)
    if (!userEntitlement || !isUnlimited(userEntitlement.tier)) {
      const { data: contextData, error: contextError } = await supabase.rpc('get_user_generation_context', {
        p_user_id: userId,
        p_feature: feature,
        p_cost: cost,
        p_tz_offset_minutes: timezone_offset_minutes,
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

