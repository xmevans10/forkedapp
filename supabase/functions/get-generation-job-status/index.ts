/**
 * Get Generation Job Status Edge Function
 * 
 * Returns job status, result, and error for a given job ID
 * Validates that the user owns the job
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

function hashUserId(userId: string): string {
    let hash = 0;
    for (let i = 0; i < userId.length; i++) {
        const char = userId.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    return "uid_" + Math.abs(hash).toString(36).substring(0, 8);
}

Deno.serve(async (req: Request) => {
    console.log(`[get-job-status] Request received: ${req.method} ${req.url}`);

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
            console.error(`[get-job-status] Auth error:`, authError);
            return new Response("Unauthorized", { status: 401 });
        }

        const userId = user.id;
        console.log(`[get-job-status] Authenticated user: ${hashUserId(userId)}`);

        // Parse request body
        const body = await req.json().catch(() => ({}));
        const { job_id } = body;

        if (!job_id) {
            return new Response(JSON.stringify({ error: 'job_id is required' }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        console.log(`[get-job-status] Fetching job: ${job_id}`);

        // Fetch job (RLS ensures user can only see their own jobs)
        const { data: job, error: fetchError } = await supabase
            .from('generation_jobs')
            .select('*')
            .eq('id', job_id)
            .eq('user_id', userId)
            .single();

        if (fetchError) {
            console.error(`[get-job-status] Fetch error:`, fetchError);

            if (fetchError.code === 'PGRST116') {
                return new Response(JSON.stringify({ error: 'Job not found' }), {
                    status: 404,
                    headers: { 'Content-Type': 'application/json' },
                });
            }

            return new Response(JSON.stringify({ error: 'Failed to fetch job' }), {
                status: 500,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        console.log(`[get-job-status] Job status: ${job.status}`);

        // Return job status
        return new Response(JSON.stringify({
            job_id: job.id,
            status: job.status,
            job_type: job.job_type,
            result: job.result,
            error: job.error,
            retry_count: job.retry_count,
            created_at: job.created_at,
            updated_at: job.updated_at,
            completed_at: job.completed_at,
        }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
        });

    } catch (error: any) {
        console.error("[get-job-status] Exception:", error);
        return new Response(JSON.stringify({
            error: 'Internal server error',
            details: error.message,
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
        });
    }
});
