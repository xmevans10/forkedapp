/**
 * Gemini API Integration
 * Calls server-side Gemini via Supabase Edge Functions
 * Removes client-side API key dependency
 * 
 * 🚨 SECURITY: API keys now managed server-side only
 */

import { supabase } from './supabase';
import { log } from '../lib/logger';
import {
  createRecipeGenerationError,
  categorizeError,
  type RecipeGenerationError,
} from '../lib/errors/recipe-generation';

/**
 * Build a Gemini-compatible text generation payload
 */
function buildGeminiTextPayload(prompt: string) {
  return {
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: prompt,
          },
        ],
      },
    ],
  };
}

/**
 * Extract text from Gemini response safely
 */
function extractTextFromGemini(result: any): string {
  try {
    const part = result?.candidates?.[0]?.content?.parts?.find((p: any) => p.text);
    return part?.text ?? '';
  } catch (error) {
    log.error('[Gemini] Failed to extract text from response', { error });
    return '';
  }
}

/**
 * Map Supabase function errors to standardized errors with status and category
 */
function mapFunctionError(error: any): RecipeGenerationError {
  const status = error?.context?.response?.status ?? error?.status ?? 500;
  const originalError = error instanceof Error ? error : new Error(String(error));

  const category = categorizeError(originalError);
  const message = originalError.message || 'Generation failed';

  return createRecipeGenerationError(message, category, {
    status,
    cause: originalError,
  });
}

/**
 * Generate text via Gemini through Edge Function
 * Handles authentication, rate limiting, and quota checking server-side
 * Includes timeout protection (60 seconds default)
 */
export async function generateTextViaEdge(
  prompt: string,
  feature: string = 'text_generate',
  cost: number = 1,
  timeoutMs: number = 60000
): Promise<string> {
  if (!prompt || prompt.trim().length === 0) {
    throw createRecipeGenerationError(
      'Prompt cannot be empty',
      'invalid-input'
    );
  }

  const payload = buildGeminiTextPayload(prompt);

  try {
    log.info('[Gemini] Calling ai-generate-text Edge Function', {
      feature,
      cost,
      timeoutMs,
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => {
        reject(
          createRecipeGenerationError(
            `Request timed out after ${timeoutMs}ms`,
            'timeout',
            { retryable: true }
          )
        );
      }, timeoutMs);
    });

    const invokePromise = supabase.functions.invoke('ai-generate-text', {
      body: {
        feature,
        cost,
        payload,
      },
    });

    const { data, error } = await Promise.race([invokePromise, timeoutPromise]);

    log.info('[Gemini] Edge function response received', {
      hasError: !!error,
      hasData: !!data,
      dataKeys: data ? Object.keys(data) : null,
      errorKeys: error ? Object.keys(error) : null
    });

    if (error) {
      log.error('[Gemini] Edge function returned error', {
        error: error.message,
        context: error.context,
        status: error.status,
        statusCode: error.statusCode
      });
      throw mapFunctionError(error);
    }

    log.info('[Gemini] Edge function call successful', {
      responseSize: JSON.stringify(data).length
    });

    const text = extractTextFromGemini(data);
    if (!text) {
      log.error('[Gemini] No text extracted from response', { data });
      throw createRecipeGenerationError(
        'No text generated from response',
        'generation-failed'
      );
    }

    log.info('[Gemini] Text extracted successfully', {
      textLength: text.length
    });

    return text;
  } catch (error) {
    // If it's already a RecipeGenerationError, preserve it
    if (error && typeof error === 'object' && 'code' in error) {
      log.error('[Gemini] Text generation failed', {
        category: (error as RecipeGenerationError).code,
        status: (error as RecipeGenerationError).status,
        message: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }

    // Otherwise, wrap it
    const e = error instanceof Error ? error : new Error(String(error));
    const category = categorizeError(e);
    const standardizedError = createRecipeGenerationError(e.message, category, {
      cause: e,
    });

    log.error('[Gemini] Text generation failed', {
      category: standardizedError.code,
      status: standardizedError.status,
      message: standardizedError.message,
    });

    throw standardizedError;
  }
}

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
 * Enqueue a generation job for async processing
 * Returns job ID immediately for polling
 */
export async function enqueueGenerationJob(
  prompt: string,
  feature: string = 'recipe_package',
  cost: number = 1,
  options: Record<string, any> = {}
): Promise<string> {
  if (!prompt || prompt.trim().length === 0) {
    throw createRecipeGenerationError(
      'Prompt cannot be empty',
      'invalid-input'
    );
  }

  try {
    log.info('[Gemini] Enqueuing generation job', {
      feature,
      cost,
      promptLength: prompt.length,
    });

    const { data, error } = await supabase.functions.invoke('enqueue-generation-job', {
      body: {
        job_type: 'text',
        prompt: prompt.trim(),
        options,
        feature,
        cost,
      },
    });

    if (error) {
      log.error('[Gemini] Failed to enqueue job', { error });
      throw mapFunctionError(error);
    }

    if (!data || !data.job_id) {
      throw createRecipeGenerationError(
        'No job ID returned from enqueue',
        'generation-failed'
      );
    }

    log.info('[Gemini] Job enqueued successfully', { jobId: data.job_id });
    return data.job_id;

  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error) {
      throw error;
    }

    const e = error instanceof Error ? error : new Error(String(error));
    const category = categorizeError(e);
    throw createRecipeGenerationError(e.message, category, { cause: e });
  }
}

/**
 * Poll job status until completion or timeout
 * Returns the job result or throws an error
 */
export async function pollJobStatus(
  jobId: string,
  maxPollDurationMs: number = 60000,
  pollIntervalMs: number = 2000
): Promise<any> {
  const startTime = Date.now();
  let attempts = 0;

  log.info('[Gemini] Starting job polling', { jobId, maxPollDurationMs, pollIntervalMs });

  while (Date.now() - startTime < maxPollDurationMs) {
    attempts++;

    try {
      const { data, error } = await supabase.functions.invoke('get-generation-job-status', {
        body: { job_id: jobId },
      });

      if (error) {
        log.error('[Gemini] Failed to fetch job status', { error, jobId });
        throw mapFunctionError(error);
      }

      const job = data as GenerationJob;
      log.info('[Gemini] Job status poll', {
        jobId,
        status: job.status,
        attempt: attempts,
        elapsedMs: Date.now() - startTime,
      });

      if (job.status === 'completed') {
        log.info('[Gemini] Job completed successfully', { jobId });
        return job.result;
      }

      if (job.status === 'failed') {
        log.error('[Gemini] Job failed', { jobId, error: job.error });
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
      log.warn('[Gemini] Poll attempt failed, will retry', {
        jobId,
        attempt: attempts,
        error: error instanceof Error ? error.message : String(error),
      });

      await new Promise(resolve => setTimeout(resolve, pollIntervalMs));
    }
  }

  // Timeout reached
  log.error('[Gemini] Job polling timeout', { jobId, attempts, maxPollDurationMs });
  throw createRecipeGenerationError(
    'Job is taking longer than expected. Please check back in a moment.',
    'timeout',
    { retryable: true }
  );
}

/**
 * Generate text via job queue (enqueue + poll)
 * Provides resilient generation with automatic retries
 * Falls back to direct generation if enqueue fails
 */
export async function generateTextViaJob(
  prompt: string,
  feature: string = 'recipe_package',
  cost: number = 1,
  options: Record<string, any> = {},
  maxPollDurationMs: number = 60000
): Promise<string> {
  try {
    // Try to enqueue job
    const jobId = await enqueueGenerationJob(prompt, feature, cost, options);

    // Poll for result
    const result = await pollJobStatus(jobId, maxPollDurationMs);

    // Extract text from result
    const text = extractTextFromGemini(result);
    if (!text) {
      throw createRecipeGenerationError(
        'No text generated from job result',
        'generation-failed'
      );
    }

    return text;

  } catch (error) {
    // If enqueue failed with quota/rate limit error, throw it
    if (error && typeof error === 'object' && 'code' in error) {
      const err = error as RecipeGenerationError;
      if (err.code === 'quota-exceeded' || err.code === 'rate-limited' ||
        err.code === 'billing-delinquent' || err.code === 'user-banned') {
        throw error;
      }
    }

    // For other errors, fall back to direct generation
    log.warn('[Gemini] Job-based generation failed, falling back to direct generation', {
      error: error instanceof Error ? error.message : String(error),
    });

    return generateTextViaEdge(prompt, feature, cost);
  }
}

/**
 * Legacy export for backwards compatibility
 * Properly initialized model interface for prompt classification
 */
export const geminiTextModel = {
  generateContent: async (prompt: string) => {
    // Use shorter timeout for classification (5 seconds)
    const text = await generateTextViaEdge(prompt, 'text_generate', 1, 5000);
    return {
      response: {
        text: () => text,
      },
    };
  },
};

/**
 * Fallback models (deprecated - no longer used)
 * @deprecated Edge Function handles model selection server-side
 */
export const textModelFallback1 = geminiTextModel;
export const textModelFallback2 = geminiTextModel;

/**
 * Image models (deprecated)
 * @deprecated Use services/flux.ts instead
 */
export const geminiImageModel = {};
export const imageModelFallback = {};

export default {
  generateTextViaEdge,
  generateTextViaJob,
  enqueueGenerationJob,
  pollJobStatus,
};
