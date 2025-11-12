/**
 * Black Forest Labs Flux API Integration
 * Routes through Supabase Edge Function for API key security
 * 
 * 🚨 SECURITY: API keys now managed server-side only
 */

import { supabase } from './supabase';
import { generateStyleBasedImagePrompt } from './flux/prompts';
import { sanitizeInput, containsPromptInjection } from '@utils';
import { log } from '../lib/logger';

interface FluxRequest {
  prompt: string;
  width?: number;
  height?: number;
  prompt_upsampling?: boolean;
  seed?: number;
  safety_tolerance?: number;
  output_format?: 'jpeg' | 'png';
  webhook_url?: string;
  webhook_secret?: string;
}

interface FluxResponse {
  success: boolean;
  imageUrl?: string;
  error?: string;
}

interface FluxResult {
  status: 'Ready' | 'Error' | 'Failed' | 'Processing';
  result?: {
    sample: string; // Signed URL
  };
  error?: string;
}

/**
 * Download and store image from temporary BFL URL to Supabase Storage
 * @param signedUrl Temporary signed URL from BFL
 * @param userId User ID for storage path
 * @param recipeId Recipe ID for filename
 * @returns Promise with permanent public URL or null if failed
 */
export async function downloadAndStoreImage(
  signedUrl: string, 
  userId: string, 
  recipeId: string
): Promise<string | null> {
  try {
    if (!signedUrl.startsWith('https://')) {
      console.error('[Storage] Rejected non-HTTPS signed URL from Flux.');
      return null;
    }

    // Download the image from the signed URL
    const imageResponse = await fetch(signedUrl);
    if (!imageResponse.ok) {
      console.error('[Storage] Failed to download image:', imageResponse.status);
      return null;
    }

    const contentType = imageResponse.headers.get('content-type') ?? '';
    if (!contentType.startsWith('image/')) {
      console.error('[Storage] Rejected Flux response with unexpected content type:', contentType);
      return null;
    }

    const contentLengthHeader = imageResponse.headers.get('content-length');
    if (contentLengthHeader) {
      const contentLength = Number(contentLengthHeader);
      if (!Number.isNaN(contentLength) && contentLength > 15 * 1024 * 1024) {
        console.error('[Storage] Rejected Flux image larger than 15MB');
        return null;
      }
    }

    const imageBuffer = await imageResponse.arrayBuffer();
    const imageBytes = new Uint8Array(imageBuffer);
    
    // Generate filename with user prefix for storage policy compliance
    const filename = `${userId}/${recipeId}.jpg`;
    
    // Upload to Supabase Storage
    const { error } = await supabase.storage
      .from('recipe-images')
      .upload(filename, imageBytes, {
        contentType: 'image/jpeg',
        upsert: true
      });
    
    if (error) {
      console.error('[Storage] Failed to upload image:', error);
      return null;
    }
    
    // Get the public URL
    const { data: urlData } = supabase.storage
      .from('recipe-images')
      .getPublicUrl(filename);

    return urlData.publicUrl;
    
  } catch (error) {
    console.error('[Storage] Error downloading and storing image:', error);
    return null;
  }
}

/**
 * Map Supabase function errors to typed errors with status
 */
function mapFunctionError(error: any): Error & { status?: number } {
  const status = error?.context?.response?.status ?? error?.status ?? 500;
  const message =
    status === 402
      ? 'Payment Required'
      : status === 429
      ? 'Rate limited'
      : 'Generation failed';
  const e = new Error(message) as any;
  e.status = status;
  return e;
}

/**
 * Generate an image using Black Forest Labs Flux1.1 Pro
 * @param prompt Text description of the desired image
 * @param options Additional generation options
 * @param userId User ID for storage (optional, for persistence)
 * @param recipeId Recipe ID for storage (optional, for persistence)
 * @returns Promise with the image URL or error
 */
export async function generateFluxImage(
  prompt: string,
  options: Partial<FluxRequest> = {},
  userId?: string,
  recipeId?: string
): Promise<{ success: boolean; imageUrl?: string; error?: string }> {
  try {
    const sanitizedPrompt = sanitizeInput(prompt, 600);
    if (!sanitizedPrompt) {
      return {
        success: false,
        error: 'Prompt is empty or invalid.',
      };
    }

    if (containsPromptInjection(prompt)) {
      return {
        success: false,
        error: 'Prompt contains unsupported instructions.',
      };
    }

    // Create the request payload
    const payload: FluxRequest = {
      prompt: sanitizedPrompt,
      width: 1024,
      height: 1024,
      output_format: 'jpeg',
      prompt_upsampling: true,
      safety_tolerance: 2,
      ...options,
    };

    log.info('[Flux] Calling ai-generate-image Edge Function', {
      promptLength: sanitizedPrompt.length,
    });

    const { data, error } = await supabase.functions.invoke('ai-generate-image', {
      body: {
        feature: 'image_generate',
        cost: 1,
        provider: 'flux',
        payload,
      },
    });

    if (error) {
      throw mapFunctionError(error);
    }

    if (!data?.imageUrl) {
      return {
        success: false,
        error: data?.error || 'No image URL returned',
      };
    }

    return {
      success: true,
      imageUrl: data.imageUrl,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error occurred';
    log.error('[Flux] Error generating image', { error: message });
    return {
      success: false,
      error: message,
    };
  }
}

/**
 * Legacy polling function (deprecated)
 * @deprecated Polling now handled server-side by Edge Function
 */
async function pollForFluxResult(
  pollingUrl: string,
  requestId: string,
  userId?: string,
  recipeId?: string
): Promise<{ success: boolean; imageUrl?: string; error?: string }> {
  redactingLog.warn('[Flux] Legacy pollForFluxResult called - should use Edge Function instead');
  return {
    success: false,
    error: 'Legacy polling deprecated - use Edge Function',
  };
}

// NOTE: generateArtDirectorPrompt has been moved to services/flux/prompts.ts
// Import generateStyleBasedImagePrompt from there instead

/**
 * Generate a recipe image using Flux with Art Director-style prompts
 * @param recipeTitle Title of the recipe
 * @param style Cuisine style
 * @param userId User ID for storage (optional, for persistence)
 * @param recipeId Recipe ID for storage (optional, for persistence)
 * @returns Promise with the image URL or error
 */
export async function generateRecipeImage(
  recipeTitle: string,
  style: string = 'comfort',
  userId?: string,
  recipeId?: string,
  imageStyle: string = 'professional'
): Promise<{ success: boolean; imageUrl?: string; error?: string }> {
  
  const safeTitle = sanitizeInput(recipeTitle, 120) || 'Recipe';
  const baseStyle = sanitizeInput(style, 40) || 'comfort';
  const requestedStyle = sanitizeInput(imageStyle, 40);
  const safeImageStyle = requestedStyle || baseStyle || 'professional';
  
  // Generate detailed Art Director prompt using the shared function
  const enhancedPrompt = generateStyleBasedImagePrompt(safeTitle, safeImageStyle);
  
  // Log prompt for debugging and prompt engineering
  const { logFluxPromptSent } = await import('../utils/telemetry');
  logFluxPromptSent(safeTitle, enhancedPrompt, {
    width: 1024,
    height: 1024,
    prompt_upsampling: true,
    output_format: 'jpeg',
  });
  
  const result = await generateFluxImage(enhancedPrompt, {
    width: 1024,
    height: 1024,
    prompt_upsampling: true, // Enhance prompt for better results
    output_format: 'jpeg',
  }, userId, recipeId);

  // NOTE: Usage logging moved to high-level callers (generateRecipeImageWithQuotaCheck, regenerateRecipeImage)
  // to avoid duplicate billing when this function is called from multiple code paths

  return result;
}
