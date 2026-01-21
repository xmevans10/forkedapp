/**
 * Process Generation Jobs Worker Edge Function
 * 
 * Polls generation_jobs for pending jobs, performs pre-checks, calls Gemini/Flux,
 * updates job status, and handles retries with exponential backoff
 * 
 * Can be triggered via:
 * - HTTP endpoint (manual trigger)
 * - Cron job (scheduled polling)
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY")!;
const BFL_API_KEY = Deno.env.get("BFL_API_KEY")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GENERATION_WORKER_SECRET = Deno.env.get("GENERATION_WORKER_SECRET");

if (!GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY not configured");
}
if (!BFL_API_KEY) {
    throw new Error("BFL_API_KEY not configured");
}

const MAX_JOBS_PER_RUN = 10; // Process up to 10 jobs per invocation
const JOB_TIMEOUT_MS = 60000; // 60 seconds per job
const BFL_API_BASE_URL = "https://api.bfl.ai/v1";
const IMAGE_BUCKET = Deno.env.get("IMAGE_STORAGE_BUCKET") || "recipe-images";

function hashUserId(userId: string): string {
    let hash = 0;
    for (let i = 0; i < userId.length; i++) {
        const char = userId.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    return "uid_" + Math.abs(hash).toString(36).substring(0, 8);
}

function calculateBackoff(retryCount: number): number {
    // Exponential backoff: 1s, 2s, 4s, 8s, etc.
    return Math.min(Math.pow(2, retryCount) * 1000, 60000); // Max 60 seconds
}

async function pollFluxResult(
    pollingUrl: string,
    bflKey: string,
    jobId: string,
    maxAttempts: number = 60
): Promise<{ success: boolean; imageUrl?: string; error?: string }> {
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 1000)); // Wait 1 second between polls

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

            console.log(`[worker] Flux job ${jobId} status: ${status} (attempt ${attempt + 1}/${maxAttempts})`);
        } catch (err: any) {
            console.warn(`[worker] Poll attempt ${attempt + 1} failed for job ${jobId}:`, err.message);
            // Continue polling on error
        }
    }

    return {
        success: false,
        error: "Image generation timed out",
    };
}

async function processTextJob(
    supabase: any,
    job: any
): Promise<{ success: boolean; result?: any; error?: string; shouldRetry?: boolean }> {
    try {
        console.log(`[worker] Processing text job ${job.id}`);

        // Build Gemini payload
        const payload = {
            contents: [
                {
                    role: 'user',
                    parts: [
                        {
                            text: job.prompt,
                        },
                    ],
                },
            ],
        };

        console.log(`[worker] Calling Gemini API for job ${job.id}`);
        const response = await fetch(
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent?key=" +
            GEMINI_API_KEY,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            }
        );

        console.log(`[worker] Gemini response status: ${response.status}`);

        if (!response.ok) {
            const errorText = await response.text();
            console.error(`[worker] Gemini error:`, errorText.substring(0, 500));

            // Determine if error is retryable
            const shouldRetry = response.status === 429 || response.status === 503 || response.status >= 500;

            return {
                success: false,
                error: `Gemini API error: ${response.status} ${response.statusText}`,
                shouldRetry,
            };
        }

        const result = await response.json();
        console.log(`[worker] Gemini response parsed successfully`);

        // Consume quota now that generation succeeded
        const feature = job.metadata?.feature || 'recipe_package';
        const cost = job.metadata?.cost || 1;

        console.log(`[worker] Consuming quota: feature=${feature}, cost=${cost}`);
        const { error: quotaError } = await supabase.rpc('check_and_consume_usage', {
            p_user_id: job.user_id,
            p_feature: feature,
            p_cost: cost,
            p_return_extended: false,
        });

        if (quotaError) {
            console.warn(`[worker] Quota consumption failed (non-blocking):`, quotaError);
        }

        return {
            success: true,
            result,
        };

    } catch (error: any) {
        console.error(`[worker] Text job processing error:`, error);
        return {
            success: false,
            error: error.message || 'Unknown error',
            shouldRetry: true, // Default to retry on exceptions
        };
    }
}

async function processImageJob(
    supabase: any,
    job: any
): Promise<{ success: boolean; result?: any; error?: string; shouldRetry?: boolean }> {
    try {
        console.log(`[worker] Processing image job ${job.id}`);

        // Extract parameters from job
        const prompt = job.prompt;
        const options = job.options || {};
        const provider = options.provider || job.metadata?.provider || 'flux';

        // Handle legacy jobs without provider in options
        if (!options.provider && job.metadata?.provider) {
            console.log(`[worker] Legacy job ${job.id}: using provider from metadata: ${provider}`);
        }

        console.log(`[worker] Image job params: provider=${provider}, prompt_length=${prompt.length}`);

        if (provider === 'flux') {
            // Call Flux API
            console.log(`[worker] Calling Flux API for job ${job.id}`);

            const fluxPayload = {
                prompt,
                width: options.width || 1024,
                height: options.height || 1024,
                output_format: options.output_format || 'jpeg',
                prompt_upsampling: options.prompt_upsampling !== false,
                safety_tolerance: options.safety_tolerance || 2,
            };

            const response = await fetch(`${BFL_API_BASE_URL}/flux-pro-1.1`, {
                method: "POST",
                headers: {
                    accept: "application/json",
                    "x-key": BFL_API_KEY,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(fluxPayload),
            });

            console.log(`[worker] Flux API response status: ${response.status}`);

            if (!response.ok) {
                const errorText = await response.text();
                console.error(`[worker] Flux API error for job ${job.id}:`, {
                    status: response.status,
                    statusText: response.statusText,
                    errorText: errorText.substring(0, 500),
                });

                // Classify error for retry logic
                const shouldRetry = response.status === 429 || response.status === 503 || response.status >= 500;

                return {
                    success: false,
                    error: `Flux API error: ${response.status} ${response.statusText}`,
                    shouldRetry,
                };
            }

            const fluxData = await response.json();
            const { polling_url } = fluxData;

            if (!polling_url) {
                return {
                    success: false,
                    error: 'No polling URL returned from Flux',
                    shouldRetry: false,
                };
            }

            console.log(`[worker] Flux job ${job.id} submitted, polling URL: ${polling_url}`);

            // Poll for result
            const pollResult = await pollFluxResult(polling_url, BFL_API_KEY, job.id);

            if (!pollResult.success) {
                return {
                    success: false,
                    error: pollResult.error || 'Image generation failed',
                    shouldRetry: true, // Retry on polling failures
                };
            }

            // Store image in Supabase Storage
            const imageUrl = pollResult.imageUrl!;
            console.log(`[worker] Flux job ${job.id} completed, storing image`);

            // Download image and upload to storage
            const imageResponse = await fetch(imageUrl);
            if (!imageResponse.ok) {
                return {
                    success: false,
                    error: `Failed to download image: ${imageResponse.status}`,
                    shouldRetry: false,
                };
            }

            const imageBlob = await imageResponse.blob();
            const fileName = `flux-${job.id}-${Date.now()}.jpeg`;
            const filePath = `generated/${job.user_id}/${fileName}`;

            // Upload to Supabase Storage
            const { data: uploadData, error: uploadError } = await supabase.storage
                .from(IMAGE_BUCKET)
                .upload(filePath, imageBlob, {
                    contentType: 'image/jpeg',
                    upsert: false,
                });

            if (uploadError) {
                console.error(`[worker] Storage upload error for job ${job.id}:`, uploadError);
                return {
                    success: false,
                    error: `Storage upload failed: ${uploadError.message}`,
                    shouldRetry: false,
                };
            }

            // Get public URL
            const { data: publicUrlData } = supabase.storage
                .from(IMAGE_BUCKET)
                .getPublicUrl(filePath);

            const publicUrl = publicUrlData.publicUrl;

            // Consume quota AFTER successful generation
            const feature = job.metadata?.feature || 'image_generate';
            const cost = job.metadata?.cost || 1;

            console.log(`[worker] Consuming quota for image job ${job.id}: feature=${feature}, cost=${cost}`);
            const { error: quotaError } = await supabase.rpc('check_and_consume_usage', {
                p_user_id: job.user_id,
                p_feature: feature,
                p_cost: cost,
                p_return_extended: false,
            });

            if (quotaError) {
                console.warn(`[worker] Quota consumption failed for job ${job.id} (non-blocking):`, quotaError);
            }

            return {
                success: true,
                result: {
                    imageUrl: publicUrl,
                    publicUrl,
                },
            };

        } else if (provider === 'gemini') {
            // TODO: Implement Gemini image generation if needed
            return {
                success: false,
                error: `Gemini image provider not yet implemented`,
                shouldRetry: false,
            };
        } else {
            return {
                success: false,
                error: `Unknown image provider: ${provider}`,
                shouldRetry: false,
            };
        }

    } catch (error: any) {
        console.error(`[worker] Image job processing error for job ${job.id}:`, error);
        return {
            success: false,
            error: error.message || 'Unknown error',
            shouldRetry: true, // Default to retry on exceptions
        };
    }
}

async function processJob(supabase: any, job: any): Promise<void> {
    console.log(`[worker] Processing job ${job.id} (type: ${job.job_type}, retry: ${job.retry_count})`);

    // Update job status to 'processing'
    await supabase
        .from('generation_jobs')
        .update({ status: 'processing', updated_at: new Date().toISOString() })
        .eq('id', job.id);

    // Pre-check quota (skip for retries - already checked on enqueue)
    if (job.retry_count === 0) {
        const feature = job.metadata?.feature || 'recipe_package';
        const cost = job.metadata?.cost || 1;

        console.log(`[worker] Pre-checking quota for job ${job.id}`);
        const { data: contextData, error: contextError } = await supabase.rpc(
            'get_user_generation_context',
            {
                p_user_id: job.user_id,
                p_feature: feature,
                p_cost: cost,
            }
        );

        if (contextError || !contextData || contextData.length === 0) {
            console.error(`[worker] Context check failed:`, contextError);
            await supabase
                .from('generation_jobs')
                .update({
                    status: 'failed',
                    error: 'Failed to verify quota',
                    completed_at: new Date().toISOString(),
                })
                .eq('id', job.id);
            return;
        }

        const context = contextData[0];
        if (!context.allowed) {
            console.log(`[worker] Job ${job.id} blocked: ${context.reason}`);
            await supabase
                .from('generation_jobs')
                .update({
                    status: 'failed',
                    error: `Generation blocked: ${context.reason}`,
                    completed_at: new Date().toISOString(),
                })
                .eq('id', job.id);
            return;
        }
    }

    // Process based on job type
    let processingResult;
    if (job.job_type === 'text') {
        processingResult = await processTextJob(supabase, job);
    } else if (job.job_type === 'image') {
        processingResult = await processImageJob(supabase, job);
    } else {
        processingResult = {
            success: false,
            error: `Unknown job type: ${job.job_type}`,
            shouldRetry: false,
        };
    }

    // Update job based on result
    if (processingResult.success) {
        console.log(`[worker] Job ${job.id} completed successfully`);
        await supabase
            .from('generation_jobs')
            .update({
                status: 'completed',
                result: processingResult.result,
                completed_at: new Date().toISOString(),
            })
            .eq('id', job.id);

        // Log success event
        console.info(JSON.stringify({
            ev: 'generation_job_completed',
            uid: hashUserId(job.user_id),
            job_id: job.id,
            job_type: job.job_type,
            retry_count: job.retry_count,
            timestamp: new Date().toISOString(),
        }));

    } else {
        console.error(`[worker] Job ${job.id} failed: ${processingResult.error}`);

        // Determine if we should retry
        const shouldRetry = processingResult.shouldRetry && job.retry_count < job.max_retries;

        if (shouldRetry) {
            const nextRetryAt = new Date(Date.now() + calculateBackoff(job.retry_count));
            console.log(`[worker] Scheduling retry for job ${job.id} at ${nextRetryAt.toISOString()}`);

            await supabase
                .from('generation_jobs')
                .update({
                    status: 'pending',
                    retry_count: job.retry_count + 1,
                    next_retry_at: nextRetryAt.toISOString(),
                    metadata: {
                        ...job.metadata,
                        last_error: processingResult.error,
                        last_retry_at: new Date().toISOString(),
                    },
                })
                .eq('id', job.id);

            // Log retry event
            console.info(JSON.stringify({
                ev: 'generation_job_retry_scheduled',
                uid: hashUserId(job.user_id),
                job_id: job.id,
                retry_count: job.retry_count + 1,
                next_retry_at: nextRetryAt.toISOString(),
                timestamp: new Date().toISOString(),
            }));

        } else {
            console.log(`[worker] Job ${job.id} permanently failed (no more retries)`);
            await supabase
                .from('generation_jobs')
                .update({
                    status: 'failed',
                    error: processingResult.error,
                    completed_at: new Date().toISOString(),
                })
                .eq('id', job.id);

            // Log failure event
            console.info(JSON.stringify({
                ev: 'generation_job_failed',
                uid: hashUserId(job.user_id),
                job_id: job.id,
                job_type: job.job_type,
                retry_count: job.retry_count,
                error: processingResult.error,
                timestamp: new Date().toISOString(),
            }));
        }
    }
}

Deno.serve(async (req: Request) => {
    console.log(`[worker] Request received: ${req.method} ${req.url}`);

    const url = new URL(req.url);
    const authHeader = req.headers.get("Authorization");
    const headerToken = authHeader ? authHeader.replace(/^Bearer\s+/i, "").trim() : null;
    const hasServiceRoleAuth = Boolean(headerToken && headerToken === SUPABASE_SERVICE_ROLE_KEY);
    const requestSecret = url.searchParams.get("secret");
    const hasSecretAuth = Boolean(
        GENERATION_WORKER_SECRET && requestSecret && requestSecret === GENERATION_WORKER_SECRET
    );

    if (!hasServiceRoleAuth && !hasSecretAuth) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
        });
    }

    try {
        // Create service-role client
        const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

        // Parse request body to check for specific job trigger
        let specificJobId: string | null = null;
        try {
            const body = await req.json();
            if (body && body.job_id) {
                specificJobId = body.job_id;
                console.log(`[worker] Triggered for specific job: ${specificJobId}`);
            }
        } catch (e) {
            // Ignore JSON parse errors (might be empty body from cron)
        }

        // If triggered for a specific job, process it immediately (Queue Jumping)
        if (specificJobId) {
            const { data: job, error: fetchError } = await supabase
                .from('generation_jobs')
                .select('*')
                .eq('id', specificJobId)
                .single();

            if (fetchError || !job) {
                console.error(`[worker] Failed to fetch specific job ${specificJobId}:`, fetchError);
                // Fall through to normal processing in case it was a race condition
            } else if (job.status !== 'pending') {
                console.log(`[worker] Specific job ${specificJobId} is not pending (status: ${job.status}), skipping`);
                // Job might have been picked up by another worker already
                return new Response(JSON.stringify({ message: 'Job already processed' }), {
                    status: 200,
                    headers: { 'Content-Type': 'application/json' },
                });
            } else {
                console.log(`[worker] Processing high-priority job ${specificJobId}`);
                await processJob(supabase, job);
                return new Response(JSON.stringify({
                    message: 'Specific job processed',
                    job_id: specificJobId
                }), {
                    status: 200,
                    headers: { 'Content-Type': 'application/json' },
                });
            }
        }

        // --- Standard Polling Logic (Fallback/Cron) ---

        // First, reset any stuck jobs (jobs in 'processing' for more than 5 minutes)
        // This handles worker crashes or network issues
        console.log(`[worker] Checking for stuck jobs`);
        const { data: resetData, error: resetError } = await supabase.rpc('reset_stuck_generation_jobs');

        if (resetError) {
            console.error(`[worker] Failed to reset stuck jobs:`, resetError);
            // Continue anyway - this is not critical
        } else if (resetData && resetData.length > 0) {
            const resetCount = resetData[0].reset_count || 0;
            if (resetCount > 0) {
                console.log(`[worker] Reset ${resetCount} stuck jobs`);
            }
        }

        // Fetch pending jobs (status='pending' and (next_retry_at is null OR next_retry_at <= NOW()))
        const now = new Date().toISOString();
        const { data: jobs, error: fetchError } = await supabase
            .from('generation_jobs')
            .select('*')
            .eq('status', 'pending')
            .or(`next_retry_at.is.null,next_retry_at.lte.${now}`)
            .order('created_at', { ascending: true })
            .limit(MAX_JOBS_PER_RUN);

        if (fetchError) {
            console.error(`[worker] Failed to fetch jobs:`, fetchError);
            return new Response(JSON.stringify({ error: 'Failed to fetch jobs' }), {
                status: 500,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        if (!jobs || jobs.length === 0) {
            console.log(`[worker] No pending jobs found`);
            return new Response(JSON.stringify({
                message: 'No pending jobs',
                processed: 0,
            }), {
                status: 200,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        console.log(`[worker] Found ${jobs.length} pending jobs`);

        // Process jobs with bounded concurrency to avoid overwhelming Gemini/Flux
        let processed = 0;
        let failed = 0;

        const inFlight: Promise<void>[] = [];

        async function handleJob(job: any): Promise<void> {
            try {
                await processJob(supabase, job);
                processed++;
            } catch (error: any) {
                console.error(`[worker] Failed to process job ${job.id}:`, error);
                failed++;

                // Mark job as failed
                await supabase
                    .from('generation_jobs')
                    .update({
                        status: 'failed',
                        error: `Worker error: ${error.message}`,
                        completed_at: new Date().toISOString(),
                    })
                    .eq('id', job.id);
            }
        }

        async function runWithConcurrency(): Promise<void> {
            for (const job of jobs) {
                const jobPromise = handleJob(job).finally(() => {
                    const idx = inFlight.indexOf(jobPromise);
                    if (idx !== -1) {
                        inFlight.splice(idx, 1);
                    }
                });

                inFlight.push(jobPromise);

                if (inFlight.length >= MAX_JOBS_PER_RUN) {
                    await Promise.race(inFlight);
                }
            }

            await Promise.all(inFlight);
        }

        await runWithConcurrency();

        console.log(`[worker] Processed ${processed} jobs, ${failed} failed`);

        return new Response(JSON.stringify({
            message: 'Jobs processed',
            processed,
            failed,
            total: jobs.length,
        }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
        });

    } catch (error: any) {
        console.error("[worker] Exception:", error);
        return new Response(JSON.stringify({
            error: 'Internal server error',
            details: error.message,
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
        });
    }
});
