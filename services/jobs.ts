/**
 * Shared Job Queue Utilities
 * Provides common job polling and enqueueing functionality
 */

import { supabase } from './supabase';
import { log } from '../lib/logger';
import {
  createRecipeGenerationError,
  mapFunctionError,
  type RecipeGenerationError,
} from '../lib/errors/recipe-generation';

/**
 * Job status type
 */
export interface GenerationJob {
  job_id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  job_type: 'text' | 'image';
  result?: any;
  error?: string;
  retry_count?: number;
  created_at?: string;
  updated_at?: string;
  completed_at?: string;
}

/**
 * Generic job status polling function
 * Works for both text and image generation jobs
 */
export async function pollJobStatus(
  jobId: string,
  maxPollDurationMs: number = 60000,
  pollIntervalMs: number = 1500
): Promise<any> {
  const startTime = Date.now();
  let attempts = 0;

  log.info('[Jobs] Starting job polling', { jobId, maxPollDurationMs, pollIntervalMs });

  while (Date.now() - startTime < maxPollDurationMs) {
    attempts++;

    try {
      const { data, error } = await supabase.functions.invoke('get-generation-job-status', {
        body: { job_id: jobId },
      });

      if (error) {
        log.error('[Jobs] Failed to fetch job status', { error, jobId });
        throw mapFunctionError(error);
      }

      const job = data as GenerationJob;
      log.info('[Jobs] Job status poll', {
        jobId,
        status: job.status,
        attempt: attempts,
        elapsedMs: Date.now() - startTime,
      });

      if (job.status === 'completed') {
        log.info('[Jobs] Job completed successfully', { jobId });
        return job.result;
      }

      if (job.status === 'failed') {
        log.error('[Jobs] Job failed', { jobId, error: job.error });
        throw createRecipeGenerationError(
          job.error || 'Job failed without error message',
          'generation-failed'
        );
      }

      // Job is still pending or processing - wait and poll again
      await new Promise(resolve => setTimeout(resolve, pollIntervalMs));

    } catch (error) {
      // If it's a RecipeGenerationError, throw it
      if (error && typeof error === 'object' && 'code' in error) {
        throw error;
      }

      // Otherwise, log and continue polling (might be transient network error)
      log.warn('[Jobs] Poll attempt failed, will retry', {
        jobId,
        attempt: attempts,
        error: error instanceof Error ? error.message : String(error),
      });

      await new Promise(resolve => setTimeout(resolve, pollIntervalMs));
    }
  }

  // Timeout reached
  log.error('[Jobs] Job polling timeout', { jobId, attempts, maxPollDurationMs });
  throw createRecipeGenerationError(
    'Job is taking longer than expected. Please check back in a moment.',
    'timeout',
    { retryable: true }
  );
}

/**
 * Enqueue a generation job
 * Generic helper for enqueuing jobs (can be extended for different job types)
 */
export async function enqueueJob(
  jobType: 'text' | 'image',
  prompt: string,
  options: Record<string, any> = {},
  feature: string = 'recipe_package',
  cost: number = 1
): Promise<string> {
  const { data, error } = await supabase.functions.invoke('enqueue-generation-job', {
    body: {
      job_type: jobType,
      prompt,
      options,
      feature,
      cost,
    },
  });

  if (error) {
    // Log error details for debugging before mapping
    log.error('[Jobs] Edge function returned error', {
      jobType,
      feature,
      errorStatus: error?.context?.response?.status || error?.status,
      errorMessage: error?.message,
      errorData: error?.context?.response?.data || error?.data,
    });
    
    // Map to structured error with parsed response body
    throw mapFunctionError(error);
  }

  if (!data || !data.job_id) {
    log.error('[Jobs] Edge function returned success but no job_id', { data });
    throw createRecipeGenerationError(
      'Failed to enqueue job: no job ID returned',
      'generation-failed'
    );
  }

  return data.job_id;
}



