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
        message: (error as Error).message,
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

export default { generateTextViaEdge };
