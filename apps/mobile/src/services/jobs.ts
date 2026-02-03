import { getSupabaseClient } from '@/services/supabase';
import { mapSupabaseFunctionError } from '@/lib/errors';

export type GenerationJobStatus = 'pending' | 'processing' | 'completed' | 'failed';

export type GenerationJob = {
  job_id: string;
  status: GenerationJobStatus;
  job_type: 'text' | 'image';
  result?: unknown;
  error?: string;
  retry_count?: number;
  created_at?: string;
  updated_at?: string;
  completed_at?: string;
};

export async function enqueueJob(params: {
  jobType: 'text' | 'image';
  prompt: string;
  options?: Record<string, unknown>;
  feature?: string;
  cost?: number;
}): Promise<string> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.functions.invoke('enqueue-generation-job', {
    body: {
      job_type: params.jobType,
      prompt: params.prompt,
      options: params.options ?? {},
      feature: params.feature ?? 'recipe_package',
      cost: params.cost ?? 1,
    },
  });

  if (error) throw mapSupabaseFunctionError(error);
  if (!data?.job_id) throw new Error('enqueue-generation-job returned no job_id');
  return data.job_id as string;
}

export async function pollJobResult(params: {
  jobId: string;
  maxPollMs?: number;
  intervalMs?: number;
}): Promise<unknown> {
  const supabase = getSupabaseClient();
  const maxPollMs = params.maxPollMs ?? 60_000;
  const intervalMs = params.intervalMs ?? 1_500;

  const start = Date.now();
  while (Date.now() - start < maxPollMs) {
    const { data, error } = await supabase.functions.invoke('get-generation-job-status', {
      body: { job_id: params.jobId },
    });
    if (error) throw mapSupabaseFunctionError(error);

    const job = data as GenerationJob;
    if (job.status === 'completed') return job.result;
    if (job.status === 'failed') throw new Error(job.error || 'Generation job failed');

    await new Promise((r) => setTimeout(r, intervalMs));
  }

  throw new Error('Generation timed out');
}

