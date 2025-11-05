/**
 * Black Forest Labs Flux API Integration
 * Used for high-quality food photography image generation
 * 
 * 🚨 SECURITY: Never log bflApiKey or include it in telemetry
 */

import Constants from 'expo-constants';
import axios from 'axios';
import { supabase } from './supabase';
import { generateStyleBasedImagePrompt } from './flux/prompts';
import { sanitizeInput, containsPromptInjection } from '@utils';

// Get API key from Expo constants
const bflApiKey = Constants.expoConfig?.extra?.BFL_API_KEY;

if (!bflApiKey) {
  throw new Error(
    'BFL_API_KEY is not configured. Provide it via environment variable before starting the app.'
  );
}

const BFL_API_BASE_URL = 'https://api.bfl.ai/v1';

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
  id: string;
  polling_url: string;
  status: string;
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

    // Create the request
    const requestData: FluxRequest = {
      prompt: sanitizedPrompt,
      width: 1024,
      height: 1024,
      output_format: 'jpeg',
      prompt_upsampling: false,
      safety_tolerance: 2,
      ...options,
    };

    const response = await axios.post<FluxResponse>(
      `${BFL_API_BASE_URL}/flux-pro-1.1`,
      requestData,
      {
        headers: {
          'accept': 'application/json',
          'x-key': bflApiKey,
          'Content-Type': 'application/json',
        },
      }
    );

    const { id, polling_url } = response.data;

    // Poll for the result
    return await pollForFluxResult(polling_url, id, userId, recipeId);

  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error occurred';
    console.error('[Flux] Error creating request:', message);
    return {
      success: false,
      error: message,
    };
  }
}

/**
 * Poll for the Flux image generation result
 * @param pollingUrl URL to poll for results
 * @param requestId Request ID for logging
 * @param userId User ID for storage (optional)
 * @param recipeId Recipe ID for storage (optional)
 * @returns Promise with the final result
 */
async function pollForFluxResult(
  pollingUrl: string,
  requestId: string,
  userId?: string,
  recipeId?: string
): Promise<{ success: boolean; imageUrl?: string; error?: string }> {
  const maxAttempts = 60; // 30 seconds max (0.5s intervals)
  let attempts = 0;

  while (attempts < maxAttempts) {
    try {
      await new Promise(resolve => setTimeout(resolve, 500)); // Wait 0.5 seconds
      attempts++;

      const response = await axios.get<FluxResult>(pollingUrl, {
        headers: {
          'accept': 'application/json',
          'x-key': bflApiKey,
        },
      });

      const { status, result, error } = response.data;

      if (status === 'Ready' && result?.sample) {
        if (!result.sample.startsWith('https://')) {
          console.error('[Flux] Received non-HTTPS image URL from API.');
          return {
            success: false,
            error: 'Flux returned an invalid image URL.',
          };
        }
        
        // If we have userId and recipeId, download and store the image permanently
        if (userId && recipeId) {
          const permanentUrl = await downloadAndStoreImage(result.sample, userId, recipeId);
          
          if (permanentUrl) {
            return {
              success: true,
              imageUrl: permanentUrl, // Permanent Supabase URL
            };
          } else {
            // Fallback to temporary URL if storage fails
            return {
              success: true,
              imageUrl: result.sample, // Temporary BFL URL as fallback
            };
          }
        } else {
          // No storage parameters provided, return temporary URL
          return {
            success: true,
            imageUrl: result.sample, // This is a signed URL valid for 10 minutes
          };
        }
      } else if (status === 'Error' || status === 'Failed') {
        console.error(`[Flux] Generation failed: ${error || 'Unknown error'}`);
        return {
          success: false,
          error: error || 'Image generation failed',
        };
      } else if (status === 'Processing') {
        // Continue polling
        continue;
      }

    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown polling error';
      console.error(`[Flux] Error polling for result (attempt ${attempts}):`, message);
      // Continue polling unless it's a critical error
    }
  }

  // Timeout
  console.error(`[Flux] Timeout waiting for image generation (${maxAttempts} attempts)`);
  return {
    success: false,
    error: 'Image generation timed out',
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
