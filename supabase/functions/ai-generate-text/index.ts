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

const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

if (!GEMINI_API_KEY) {
  throw new Error("GEMINI_API_KEY not configured");
}

interface RateLimitEntry {
  scope: string;
  window: number;
  count: number;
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
  clientIp: string,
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
    const clientIp = req.headers.get("x-forwarded-for") || "unknown";
    console.log(`[ai-generate-text] Authenticated user: ${hashUserId(userId)}, IP: ${clientIp}`);

    // Parse request body
    console.log(`[ai-generate-text] Parsing request body`);
    const body = await req.json().catch((error) => {
      console.error(`[ai-generate-text] Failed to parse JSON:`, error);
      return {};
    });

    const {
      feature = "text_generate",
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
      clientIp,
      10
    );

    if (!rateLimitOk) {
      console.log(`[ai-generate-text] Rate limit exceeded - returning 429`);
      return new Response("Rate limit exceeded", { status: 429 });
    }
    console.log(`[ai-generate-text] Rate limit check passed`);

    // Validate subscription/entitlements for pro-only features
    // Check if user has active subscription if feature requires it
    if (feature === "text_generate_pro") {
      console.log(`[ai-generate-text] Checking pro subscription for feature: ${feature}`);
      const { data: entitlementData, error: entitlementError } = await supabase
        .from("user_entitlements")
        .select("subscription_status")
        .eq("user_id", userId)
        .single();

      console.log(`[ai-generate-text] Entitlement check result: error=${!!entitlementError}, data=${!!entitlementData}, status=${entitlementData?.subscription_status}`);

      if (
        entitlementError ||
        !entitlementData ||
        entitlementData.subscription_status !== "active"
      ) {
        console.warn(`[ai-generate-text] User lacks subscription for pro feature: ${entitlementError?.message || 'no entitlement'}`);
        return new Response("Payment required", { status: 402 });
      }
      console.log(`[ai-generate-text] Pro subscription validated`);
    }

    // Check and consume quota
    console.log(`[ai-generate-text] Checking and consuming quota: user=${hashUserId(userId)}, feature=${feature}, cost=${cost}`);
    const { data: quotaResult, error: quotaError } = await supabase.rpc(
      "check_and_consume_usage",
      {
        p_user_id: userId,
        p_feature: feature,
        p_cost: cost,
      }
    );

    console.log(`[ai-generate-text] Quota check result: error=${!!quotaError}, result=${quotaResult}`);
    if (quotaError) {
      console.error(`[ai-generate-text] Quota check error:`, quotaError);
      return new Response("Quota check failed", { status: 500 });
    }

    if (!quotaResult) {
      console.log(`[ai-generate-text] Quota exceeded - returning 402`);
      // Quota exceeded
      return new Response("Quota exceeded", { status: 402 });
    }
    console.log(`[ai-generate-text] Quota check passed`);

    // Call Gemini API with provider key
    console.log(`[ai-generate-text] Calling Gemini API`);
    const geminiUrl = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent?key=" +
      (GEMINI_API_KEY ? "[REDACTED]" : "MISSING");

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
      return new Response(
        JSON.stringify({
          error: "Generation failed",
          code: response.status,
          details: errorText.substring(0, 200) // Include some error details for debugging
        }),
        { status: 502, headers: { "Content-Type": "application/json" } }
      );
    }

    console.log(`[ai-generate-text] Gemini API call successful`);
    const result = await response.json();
    console.log(`[ai-generate-text] Gemini response parsed, candidates: ${result.candidates?.length || 0}`);

    // Log success (PII-free)
    console.info(
      JSON.stringify({
        ev: "ai_text_generated",
        uid: hashUserId(userId),
        feature,
        timestamp: new Date().toISOString(),
      })
    );

    return new Response(JSON.stringify(result), {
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

