/**
 * Gemini API Integration
 * Calls server-side Gemini via Supabase Edge Functions
 * Removes client-side API key dependency
 * 
 * 🚨 SECURITY: API keys now managed server-side only
 */

import { supabase } from './supabase';
import { log } from '../lib/logger';
import { pollJobStatus } from './jobs';
import {
  createRecipeGenerationError,
  categorizeError,
  mapFunctionError,
  type RecipeGenerationError,
} from '../lib/errors/recipe-generation';
import { startSpan } from '@services/sentry';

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


function isRetryableFunctionError(error: any): boolean {
  const status = error?.context?.response?.status ?? error?.status ?? 500;
  const name = error?.name ?? error?.cause?.name;
  const message = (error?.message ?? '').toString().toLowerCase();

  if (typeof status === 'number' && status >= 500) return true;
  if (name === 'FunctionsFetchError') return true;
  if (message.includes('failed to fetch')) return true;
  if (message.includes('network')) return true;
  if (message.includes('timeout')) return true;
  return false;
}

function getRetryDelayMs(attempt: number): number {
  const baseDelayMs = 400;
  const maxDelayMs = 2000;
  const jitterMs = Math.floor(Math.random() * 200);
  return Math.min(maxDelayMs, baseDelayMs * attempt + jitterMs);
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
    // Track API call performance
    return await startSpan('gemini_api_call', 'http.client', async () => {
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

      const maxAttempts = 3;
      let data: any = null;
      let error: any = null;

      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        const invokePromise = supabase.functions.invoke('ai-generate-text', {
          body: {
            feature,
            cost,
            payload,
          },
        });

        const result = await Promise.race([invokePromise, timeoutPromise]);
        data = result?.data ?? null;
        error = result?.error ?? null;

        if (!error) break;
        if (!isRetryableFunctionError(error) || attempt === maxAttempts) break;

        const delayMs = getRetryDelayMs(attempt);
        log.warn('[Gemini] Retrying Edge Function call after error', {
          attempt,
          delayMs,
          error: error.message,
          status: error.status ?? error?.context?.response?.status,
        });
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }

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

      // If the Edge Function responds with a job payload, poll until completion
      if (data?.job_id) {
        log.info('[Gemini] Received job response, polling for result', {
          jobId: data.job_id,
          status: data.status,
        });

        const intervalMs = Math.max(800, Math.min(1500, Math.floor(timeoutMs / 40)));
        const jobResult = await pollJobStatus(data.job_id, timeoutMs, intervalMs);
        const text = extractTextFromGemini(jobResult);

        if (!text) {
          log.error('[Gemini] No text extracted from job result', { jobId: data.job_id });
          throw createRecipeGenerationError(
            'No text generated from job result',
            'generation-failed'
          );
        }

        log.info('[Gemini] Text extracted successfully from job result', {
          textLength: text.length
        });

        return text;
      }

      // If the response already includes a completed job result, use it directly
      if (data?.status === 'completed' && data?.result) {
        log.info('[Gemini] Using completed job result from response', {
          status: data.status
        });
        const text = extractTextFromGemini(data.result);
        if (!text) {
          log.error('[Gemini] No text extracted from completed job result', { dataKeys: Object.keys(data) });
          throw createRecipeGenerationError(
            'No text generated from completed job result',
            'generation-failed'
          );
        }
        log.info('[Gemini] Text extracted successfully', {
          textLength: text.length
        });
        return text;
      }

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
    });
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
    const intervalMs = Math.max(800, Math.min(1500, Math.floor(maxPollDurationMs / 40)));
    const result = await pollJobStatus(jobId, maxPollDurationMs, intervalMs);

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
