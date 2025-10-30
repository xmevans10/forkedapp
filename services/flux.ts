/**
 * Black Forest Labs Flux API Integration
 * Used for high-quality food photography image generation
 * 
 * 🚨 SECURITY: Never log bflApiKey or include it in telemetry
 */

import Constants from 'expo-constants';
import axios from 'axios';
import { supabase } from './supabase';
import { logUsage, calculateImageCost } from './billing';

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
    console.log('[Storage] Downloading image from BFL signed URL...');
    
    // Download the image from the signed URL
    const imageResponse = await fetch(signedUrl);
    if (!imageResponse.ok) {
      console.error('[Storage] Failed to download image:', imageResponse.status);
      return null;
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
    
    console.log('[Storage] Image stored permanently:', urlData.publicUrl);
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
    // Create the request
    const requestData: FluxRequest = {
      prompt,
      width: 1024,
      height: 1024,
      output_format: 'jpeg',
      prompt_upsampling: false,
      safety_tolerance: 2,
      ...options,
    };

    // Log full prompt and parameters for debugging (dev only)
    if (__DEV__) {
      console.log('[Flux] Full prompt sent to BFL API:');
      console.log('─'.repeat(80));
      console.log(requestData.prompt);
      console.log('─'.repeat(80));
      console.log(`[Flux] Parameters: ${JSON.stringify({
        width: requestData.width,
        height: requestData.height,
        prompt_upsampling: requestData.prompt_upsampling,
        safety_tolerance: requestData.safety_tolerance,
        output_format: requestData.output_format,
      }, null, 2)}`);
      console.log('[Flux] Creating image generation request...');
    }
    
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
    console.log(`[Flux] Request created with ID: ${id}`);

    // Poll for the result
    return await pollForFluxResult(polling_url, id, userId, recipeId);

  } catch (error) {
    console.error('[Flux] Error creating request:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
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
      if (__DEV__) {
        console.log(`[Flux] Polling attempt ${attempts}, status: ${status}`);
      }

      if (status === 'Ready' && result?.sample) {
        console.log('✅ Flux image generated successfully');
        
        // If we have userId and recipeId, download and store the image permanently
        if (userId && recipeId) {
          if (__DEV__) {
            console.log('[Storage] Attempting to download and store image permanently...');
          }
          const permanentUrl = await downloadAndStoreImage(result.sample, userId, recipeId);
          
          if (permanentUrl) {
            if (__DEV__) {
              console.log('✅ Image stored permanently in Supabase Storage');
            }
            return {
              success: true,
              imageUrl: permanentUrl, // Permanent Supabase URL
            };
          } else {
            console.warn('⚠️ Failed to store image permanently, falling back to temporary URL');
            // Fallback to temporary URL if storage fails
            return {
              success: true,
              imageUrl: result.sample, // Temporary BFL URL as fallback
            };
          }
        } else {
          // No storage parameters provided, return temporary URL
          if (__DEV__) {
            console.log('ℹ️ No storage parameters provided, returning temporary URL');
          }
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
      console.error(`[Flux] Error polling for result (attempt ${attempts}):`, error);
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

/**
 * Generate a detailed Art Director-style prompt for food photography
 * Returns structured prompt with LAYOUT, DISH, ENVIRONMENT, and CAMERA sections
 */
function generateArtDirectorPrompt(recipeTitle: string, style: string): string {
  if (__DEV__) {
    console.log(`[Art Director:Input] Recipe="${recipeTitle}", Style="${style}"`);
  }
  
  // Map styles to aesthetic choices with composition rules
  const styleMap: Record<string, { view: string; background: string; aesthetic: string; composition: string }> = {
    comfort: {
      view: '45-degree',
      background: 'Rustic wooden table with warm tones and natural grain',
      aesthetic: 'Cozy, inviting, and homestyle. Evokes warmth and nostalgia.',
      composition: 'Centered, warm, inviting composition with rustic charm',
    },
    fine: {
      view: '45-degree',
      background: 'Elegant marble surface with subtle veining',
      aesthetic: 'Refined, sophisticated, and upscale. Restaurant-quality presentation.',
      composition: 'Perfectly centered, elegant, sophisticated composition',
    },
    street: {
      view: 'top-down',
      background: 'Weathered street vendor cart or newspaper',
      aesthetic: 'Casual, authentic, and vibrant. Street food energy.',
      composition: 'Centered top-down view, casual but balanced composition',
    },
    fusion: {
      view: '45-degree',
      background: 'Modern slate or concrete surface',
      aesthetic: 'Contemporary, artistic, and innovative. Bold flavor combinations.',
      composition: 'Centered, modern, artistic composition with bold visual impact',
    },
    traditional: {
      view: '45-degree',
      background: 'Traditional serving surface appropriate to cuisine',
      aesthetic: 'Authentic, classic, and culturally respectful presentation.',
      composition: 'Centered, traditional, culturally appropriate composition',
    },
    mediterranean: {
      view: '45-degree',
      background: 'Natural stone or terracotta surface with Mediterranean colors',
      aesthetic: 'Fresh, healthy, and sun-kissed. Mediterranean lifestyle.',
      composition: 'Centered, fresh, sun-kissed composition with natural balance',
    },
    asian: {
      view: '45-degree',
      background: 'Bamboo or dark wood surface with Asian aesthetic',
      aesthetic: 'Harmonious, balanced, and umami-rich. Asian culinary tradition.',
      composition: 'Centered, harmonious, balanced composition with Asian aesthetic',
    },
    latin: {
      view: '45-degree',
      background: 'Colorful ceramic or vibrant surface with Latin flair',
      aesthetic: 'Vibrant, colorful, and spicy. Latin American energy.',
      composition: 'Centered, vibrant, colorful composition with Latin energy',
    },
    italian: {
      view: '45-degree',
      background: 'Italian marble or rustic wood with Italian colors',
      aesthetic: 'Rustic, authentic, and herbaceous. Italian culinary tradition.',
      composition: 'Centered, rustic, authentic Italian composition',
    },
    french: {
      view: '45-degree',
      background: 'Elegant French surface with sophisticated tones',
      aesthetic: 'Elegant, refined, and sophisticated. French culinary artistry.',
      composition: 'Centered, elegant, refined French composition',
    },
    bbq: {
      view: '45-degree',
      background: 'Weathered wood or metal surface with BBQ aesthetic',
      aesthetic: 'Smoky, charred, and outdoor cooking energy.',
      composition: 'Centered, smoky, outdoor cooking composition',
    },
    baked: {
      view: '45-degree',
      background: 'Warm kitchen surface with baking aesthetic',
      aesthetic: 'Warm, comforting, and home-baked goodness.',
      composition: 'Centered, warm, home-baked composition',
    },
    raw: {
      view: '45-degree',
      background: 'Natural, organic surface with fresh aesthetic',
      aesthetic: 'Fresh, natural, and uncooked vitality.',
      composition: 'Centered, fresh, natural raw food composition',
    },
    soup: {
      view: '45-degree',
      background: 'Warm, comforting surface with soup aesthetic',
      aesthetic: 'Warm, comforting, and nourishing.',
      composition: 'Centered, warm, comforting soup composition',
    },
    pasta: {
      view: '45-degree',
      background: 'Italian-inspired surface with pasta aesthetic',
      aesthetic: 'Creamy, satisfying, and Italian comfort.',
      composition: 'Centered, creamy, Italian pasta composition',
    },
    'one-pot': {
      view: '45-degree',
      background: 'Simple, practical surface with one-pot aesthetic',
      aesthetic: 'Simple, practical, and convenient cooking.',
      composition: 'Centered, simple, practical one-pot composition',
    },
  };

  const styleConfig = styleMap[style] || styleMap.comfort;
  
  const prompt = `Professional food photography: ${recipeTitle}

LAYOUT:
- View: ${styleConfig.view}
- Background: ${styleConfig.background}
- Lighting: Natural window lighting with soft diffusion, creating gentle highlights and shadows
- Style: Photorealistic, appetizing, professional food photography aesthetic
- Shadows: Soft and dimensional, enhancing depth and texture
- Focus: Sharp focus on the dish with slight background blur
- Depth: Shallow depth of field emphasizing the main dish
- Balance: Equal negative space on all sides of the dish for perfect composition

COMPOSITION:
- Primary Subject: Dish centered in frame, occupying 60-70% of image area
- Balance: Equal negative space on all sides of the dish
- Rule of Thirds: Main focal point at center intersection
- Symmetry: Balanced composition with dish as clear focal point
- Orientation: Dish positioned at center of frame, not off to sides
- Centering: Subject perfectly centered both horizontally and vertically

DISH:
- Presentation: Artfully plated with attention to color, texture, and composition
- Plate: Appropriate dishware for the style (rustic, elegant, casual, or modern)
- Contents: ${recipeTitle} with visible key ingredients
- Arrangement: Thoughtfully composed to showcase the dish's best qualities
- Garnish: Fresh herbs or complementary garnish that enhances visual appeal
- Temperature: Steam or freshness indicators if appropriate

ENVIRONMENT:
- Surface: ${styleConfig.background}
- Props: Complementary ingredients, utensils, or serving pieces that tell the dish's story
- Aesthetic: ${styleConfig.aesthetic}
- Action: Natural styling that suggests the dish is ready to be enjoyed

CAMERA:
- Framing: Medium shot with dish centered and occupying 60-70% of frame
- Positioning: Subject centered both horizontally and vertically
- Focus: Main dish in sharp focus with artistic bokeh in background
- Angle: 45-degree angle from directly above, maintaining centered composition
- Centering: Perfectly centered composition with equal space on all sides

High-resolution, photorealistic, professional food photography quality, appetizing presentation, Instagram-worthy aesthetic.`;

  if (__DEV__) {
    console.log('[Art Director:Output] Config generated for', recipeTitle);
  }
  return prompt;
}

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
  recipeId?: string
): Promise<{ success: boolean; imageUrl?: string; error?: string }> {
  if (__DEV__) {
    console.log('[Flux] Generating recipe image for:', recipeTitle);
  }
  
  // Generate detailed Art Director prompt
  const enhancedPrompt = generateArtDirectorPrompt(recipeTitle, style);
  
  if (__DEV__) {
    console.log('[Art Director] Generated dynamic config for:', recipeTitle);
  }
  
  // Log prompt for debugging and prompt engineering
  const { logFluxPromptSent } = await import('../utils/telemetry');
  logFluxPromptSent(recipeTitle, enhancedPrompt, {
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

  // Centralized usage logging for successful image generations
  if (result.success && userId) {
    const costUsd = calculateImageCost();
    await logUsage(userId, 'image_generated', {
      modelName: 'flux-pro-1.1',
      costUsd,
      recipeId,
    });
  }

  return result;
}
