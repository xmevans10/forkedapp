/**
 * Black Forest Labs Flux API Integration
 * Used for high-quality food photography image generation
 * 
 * 🚨 SECURITY: Never log bflApiKey or include it in telemetry
 */

import Constants from 'expo-constants';
import axios from 'axios';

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
 * Generate an image using Black Forest Labs Flux1.1 Pro
 * @param prompt Text description of the desired image
 * @param options Additional generation options
 * @returns Promise with the image URL or error
 */
export async function generateFluxImage(
  prompt: string,
  options: Partial<FluxRequest> = {}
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

    // Log full prompt and parameters for debugging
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
    return await pollForFluxResult(polling_url, id);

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
 * @returns Promise with the final result
 */
async function pollForFluxResult(
  pollingUrl: string,
  requestId: string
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
      console.log(`[Flux] Polling attempt ${attempts}, status: ${status}`);

      if (status === 'Ready' && result?.sample) {
        console.log('✅ Flux image generated successfully');
        return {
          success: true,
          imageUrl: result.sample, // This is a signed URL valid for 10 minutes
        };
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
  console.log(`[Art Director:Input] Recipe="${recipeTitle}", Style="${style}"`);
  
  // Map styles to aesthetic choices
  const styleMap: Record<string, { view: string; background: string; aesthetic: string }> = {
    comfort: {
      view: '45-degree',
      background: 'Rustic wooden table with warm tones and natural grain',
      aesthetic: 'Cozy, inviting, and homestyle. Evokes warmth and nostalgia.',
    },
    fine: {
      view: '45-degree',
      background: 'Elegant marble surface with subtle veining',
      aesthetic: 'Refined, sophisticated, and upscale. Restaurant-quality presentation.',
    },
    street: {
      view: 'top-down',
      background: 'Weathered street vendor cart or newspaper',
      aesthetic: 'Casual, authentic, and vibrant. Street food energy.',
    },
    fusion: {
      view: '45-degree',
      background: 'Modern slate or concrete surface',
      aesthetic: 'Contemporary, artistic, and innovative. Bold flavor combinations.',
    },
    traditional: {
      view: '45-degree',
      background: 'Traditional serving surface appropriate to cuisine',
      aesthetic: 'Authentic, classic, and culturally respectful presentation.',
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
- Framing: Close to medium shot emphasizing the dish while showing context
- Focus: Main dish in sharp focus with artistic bokeh in background

High-resolution, photorealistic, professional food photography quality, appetizing presentation, Instagram-worthy aesthetic.`;

  console.log('[Art Director:Output] Config generated for', recipeTitle);
  return prompt;
}

/**
 * Generate a recipe image using Flux with Art Director-style prompts
 * @param recipeTitle Title of the recipe
 * @param style Cuisine style
 * @returns Promise with the image URL or error
 */
export async function generateRecipeImage(
  recipeTitle: string,
  style: string = 'comfort'
): Promise<{ success: boolean; imageUrl?: string; error?: string }> {
  console.log('[Flux] Generating recipe image for:', recipeTitle);
  
  // Generate detailed Art Director prompt
  const enhancedPrompt = generateArtDirectorPrompt(recipeTitle, style);
  
  console.log('[Art Director] Generated dynamic config for:', recipeTitle);
  
  // Log prompt for debugging and prompt engineering
  const { logFluxPromptSent } = await import('../utils/telemetry');
  logFluxPromptSent(recipeTitle, enhancedPrompt, {
    width: 1024,
    height: 1024,
    prompt_upsampling: true,
    output_format: 'jpeg',
  });
  
  return await generateFluxImage(enhancedPrompt, {
    width: 1024,
    height: 1024,
    prompt_upsampling: true, // Enhance prompt for better results
    output_format: 'jpeg',
  });
}
