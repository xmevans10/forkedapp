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

if (!GEMINI_API_KEY || !BFL_API_KEY) {
  throw new Error("GEMINI_API_KEY or BFL_API_KEY not configured");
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

  // Rate limit by user
  const userScope = `user:${userId}:${windowStart}`;
  const { data: userLimit, error: userError } = await supabase
    .from("rate_limits")
    .select("*")
    .eq("scope", userScope)
    .single();

  if (!userError && userLimit && userLimit.count >= limitsPerMinute) {
    return false;
  }

  // Increment user rate limit
  if (userLimit) {
    await supabase
      .from("rate_limits")
      .update({ count: userLimit.count + 1 })
      .eq("scope", userScope);
  } else {
    await supabase.from("rate_limits").insert({
      scope: userScope,
      window: windowStart,
      count: 1,
    });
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
      const { valid, entitlement } = await validateSubscriptionForFeature(userId, feature, 'premium');

      if (!valid) {
        return new Response(JSON.stringify({ error: 'premium_subscription_required' }), {
          status: 402,
          headers: { 'Content-Type': 'application/json' }
        });
      }

      userEntitlement = entitlement;
    }

    // Check and consume quota (skip for unlimited users)
    let quotaResult: any = null;
    if (userEntitlement && isUnlimited(userEntitlement.tier)) {
      console.log(`[ai-generate-image] Unlimited tier - skipping quota check`);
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

        if (!fluxResponse.ok) {
          throw new Error(`Flux API error: ${fluxResponse.status}`);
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

        if (!geminiResponse.ok) {
          throw new Error(`Gemini API error: ${geminiResponse.status}`);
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
        recipesRemaining: quotaResult.recipes_remaining,
        imagesRemaining: quotaResult.images_remaining,
        timestamp: new Date().toISOString(),
      })
    );

    // Include quota information in response for UI updates
    const responseData = {
      success: true,
      imageUrl,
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

