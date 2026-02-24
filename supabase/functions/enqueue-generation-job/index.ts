/**
 * Enqueue Generation Job Edge Function
 * 
 * Validates auth, performs quick pre-check, and enqueues job for async processing
 * Returns jobId immediately for client polling
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { structuredLog, hashUserId } from "../_shared/logger.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

async function getGenerationContext(
    supabase: any,
    userId: string,
    feature: string,
    cost: number,
    timezoneOffsetMinutes: number
): Promise<any> {
    // Create service-role client for RPC call
    const supabaseService = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Increment rate limit BEFORE checking context (ensures rate limiting is enforced)
    const { data: rateLimitData, error: rateLimitError } = await supabaseService.rpc(
        'check_rate_limit_secure',
        {
            p_user_id: userId,
            p_limit_per_minute: 10,
        }
    );

    if (rateLimitError) {
        console.error(`[enqueue] Rate limit check error:`, rateLimitError);
        throw new Error(`Failed to check rate limit: ${rateLimitError.message}`);
    }

    if (rateLimitData && rateLimitData.length > 0 && !rateLimitData[0].allowed) {
        // Rate limit exceeded - return context with rate_limited reason
        return {
            allowed: false,
            reason: 'rate_limited',
            tier: 'unknown',
            billing_status: 'unknown',
            recipes_used: 0,
            recipes_quota: 0,
            recipes_remaining: 0,
            images_used: 0,
            images_quota: 0,
            images_remaining: 0,
            is_over_quota: false,
            period_end: null,
            rate_limited: true,
        };
    }

    // Call unified RPC with latency logging
    console.log(`[enqueue] Fetching fresh context for user ${hashUserId(userId)}`);
    const startTime = Date.now();
    const { data, error } = await supabaseService.rpc('get_user_generation_context', {
        p_user_id: userId,
        p_feature: feature,
        p_cost: cost,
        p_tz_offset_minutes: timezoneOffsetMinutes,
    });
    const durationMs = Date.now() - startTime;

    // Log RPC latency for performance monitoring
    structuredLog('context_fetch_latency', {
        duration_ms: durationMs,
        user_id: hashUserId(userId),
        feature,
        cost,
    });

    if (error) {
        console.error(`[enqueue] Context fetch error:`, error);
        throw new Error(`Failed to get generation context: ${error.message}`);
    }

    if (!data || data.length === 0 || !data[0]) {
        console.error(`[enqueue] Empty context returned for user ${hashUserId(userId)}`);
        throw new Error('No generation context returned');
    }

    const context = data[0];

    // Add safety check for the expected 'allowed' property
    if (context.allowed === undefined) {
        console.error(`[enqueue] Malformed context returned:`, context);
        throw new Error('Invalid generation context structure');
    }

    return context;
}

Deno.serve(async (req: Request) => {
    console.log(`[enqueue] Request received: ${req.method} ${req.url}`);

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
            console.error(`[enqueue] Auth error:`, authError);
            return new Response("Unauthorized", { status: 401 });
        }

        const userId = user.id;
        console.log(`[enqueue] Authenticated user: ${hashUserId(userId)}`);

        // Parse request body
        const body = await req.json().catch(() => ({}));
        const {
            job_type = 'text',
            prompt,
            options: requestOptions = {},
            feature = 'recipe_package',
            cost = 1,
            timezone_offset_minutes = 0,
            // Extract common top-level fields for convenience if they are sent outside options
            style,
            dietary_tags,
            context_snapshot
        } = body;

        // Merge top-level fields into options if not already present
        const mergedOptions = {
            ...requestOptions,
            ...(style ? { style } : {}),
            ...(dietary_tags ? { dietary_tags } : {}),
        };

        if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
            return new Response(JSON.stringify({ error: 'Prompt is required' }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        console.log(`[enqueue] Job params: type=${job_type}, feature=${feature}, cost=${cost}`);

        // Create service-role client for pre-check
        const supabaseService = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

        // Perform quick pre-check using cached context
        const context = await getGenerationContext(
            supabaseService,
            userId,
            feature,
            cost,
            timezone_offset_minutes
        );

        console.log(`[enqueue] Context check result: allowed=${context.allowed}, reason=${context.reason}`);

        if (!context.allowed) {
            // Return appropriate error based on reason
            const statusCode = context.reason === 'billing_delinquent' ? 402 :
                context.reason === 'user_banned' ? 403 :
                    context.reason === 'rate_limited' ? 429 : 402;

            return new Response(JSON.stringify({
                error: context.reason,
                message: getErrorMessage(context.reason),
                context: {
                    tier: context.tier,
                    billing_status: context.billing_status,
                    recipes_remaining: context.recipes_remaining,
                    is_over_quota: context.is_over_quota,
                },
            }), {
                status: statusCode,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        // Insert job into queue using service-role client
        const { data: job, error: insertError } = await supabaseService
            .from('generation_jobs')
            .insert({
                user_id: userId,
                job_type,
                prompt: prompt.trim(),
                options: mergedOptions,
                status: 'pending',
                metadata: {
                    feature,
                    cost,
                    enqueued_at: new Date().toISOString(),
                    timezone_offset_minutes,
                    context_snapshot,
                },
            })
            .select()
            .single();

        if (insertError) {
            console.error(`[enqueue] Job insert error:`, insertError);
            return new Response(JSON.stringify({ error: 'Failed to enqueue job' }), {
                status: 500,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        console.log(`[enqueue] Job enqueued successfully: ${job.id}`);

        // Log success event
        structuredLog('generation_job_enqueued', {
            uid: hashUserId(userId),
            job_id: job.id,
            job_type,
            feature,
            tier: context.tier,
        });

        // Trigger worker (optional - can also rely on cron)
        // For now, we'll rely on polling from the worker function

        return new Response(JSON.stringify({
            job_id: job.id,
            status: 'pending',
            message: 'Job enqueued successfully',
        }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
        });

    } catch (error: any) {
        console.error("[enqueue] Exception:", error);
        return new Response(JSON.stringify({
            error: 'Internal server error',
            details: error.message,
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
        });
    }
});

function getErrorMessage(reason: string): string {
    switch (reason) {
        case 'billing_delinquent':
            return 'Your account has a billing issue. Please update your payment method.';
        case 'user_banned':
            return 'Your account has been suspended. Please contact support.';
        case 'rate_limited':
            return 'Too many requests. Please wait a moment and try again.';
        case 'quota_exceeded':
            return 'Daily recipe limit reached. Upgrade to Pro for unlimited access.';
        default:
            return 'Generation not allowed at this time.';
    }
}
