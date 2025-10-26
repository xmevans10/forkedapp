import { 
  geminiTextModel, 
  textModelFallback1, 
  textModelFallback2,
} from './gemini';
import { generateRecipeImage as generateFluxRecipeImage } from './flux';
import { GEMINI_MODELS } from '@constants/config';
import {
  isImageGenerationAllowed,
  recordImageFailure,
  recordImageSuccess,
  recordTextFailure,
  recordTextSuccess,
  syncQuotaFromEntitlements,
} from './quotaState';
import { 
  logGeminiRequest, // Keep for backward compatibility
  logQuotaFailure,
  logImageGenerationSkipped,
  logRecipeGeneration as logRecipeCost,
  logImageGeneration as logImageCost,
  logQuotaLimitHit,
} from '@utils/telemetry';
import { 
  checkQuota, 
  logUsage, 
  calculateRecipeCost, 
  calculateImageCost,
  checkImageQuota,
} from './billing';
import { QuotaExceededError } from '../types/billing';

// Types for recipe generation
export interface RecipeStyle {
  id: string;
  name: string;
  description: string;
}

export interface DietaryTag {
  id: string;
  name: string;
  description: string;
}

export interface GeneratedRecipe {
  title: string;
  description: string;
  caption?: string;
  ingredients: Array<{
    name: string;
    amount: string;
    unit?: string;
  }>;
  steps: string[];
  prepTime: number;
  cookTime: number;
  servings: number;
  style: string;
  dietaryTags: string[];
  difficulty: 'easy' | 'medium' | 'hard';
  imagePrompt: string;
  imageUrl?: string; // Added to support infographic URL
  prompt?: string; // Original user prompt for reference/remixing
  mealType?: string;
  spiceLevel?: string;
  courseType?: string;
  customTags?: string[];
}

export interface RecipeGenerationOptions {
  prompt: string;
  style: string;
  dietaryTags: string[];
  servings?: number;
}

// Recipe styles available for selection
export const RECIPE_STYLES: RecipeStyle[] = [
  { id: 'italian', name: 'Italian', description: 'Classic Italian cuisine' },
  { id: 'asian', name: 'Asian', description: 'Asian-inspired dishes' },
  { id: 'mexican', name: 'Mexican', description: 'Traditional Mexican flavors' },
  { id: 'comfort', name: 'Comfort Food', description: 'Hearty, comforting meals' },
  { id: 'healthy', name: 'Healthy', description: 'Nutritious and balanced' },
  { id: 'quick', name: 'Quick & Easy', description: 'Fast to prepare' },
  { id: 'fancy', name: 'Fine Dining', description: 'Elegant, restaurant-quality' },
];

// Dietary tags for filtering
export const DIETARY_TAGS: DietaryTag[] = [
  { id: 'vegan', name: 'Vegan', description: 'No animal products' },
  { id: 'vegetarian', name: 'Vegetarian', description: 'No meat or fish' },
  { id: 'gluten-free', name: 'Gluten-Free', description: 'No gluten-containing ingredients' },
  { id: 'dairy-free', name: 'Dairy-Free', description: 'No dairy products' },
  { id: 'nut-free', name: 'Nut-Free', description: 'No tree nuts or peanuts' },
  { id: 'low-carb', name: 'Low-Carb', description: 'Reduced carbohydrates' },
];

// Comprehensive recipe generation prompt template
const RECIPE_GENERATION_PROMPT = `
You are a professional chef and recipe developer. Generate a complete recipe based on the user's request.

IMPORTANT: Return ONLY valid JSON in this exact format:
{
  "title": "Recipe Title",
  "description": "Brief description of the dish",
  "ingredients": [
    {"name": "ingredient name", "amount": "1 cup", "unit": "cup"},
    {"name": "another ingredient", "amount": "2", "unit": "tbsp"}
  ],
  "steps": [
    "First cooking step",
    "Second cooking step",
    "Final step"
  ],
  "prepTime": 15,
  "cookTime": 30,
  "servings": 4,
  "style": "style name",
  "dietaryTags": ["tag1", "tag2"],
  "difficulty": "medium",
  "imagePrompt": "Detailed prompt for food photography"
}

User Request: {USER_PROMPT}
Style: {STYLE}
Dietary Restrictions: {DIETARY_TAGS}

Guidelines:
- Create a delicious, well-balanced recipe
- Use appropriate cooking techniques for the style
- Include exact measurements and clear instructions
- Make the imagePrompt descriptive for food photography
- Ensure all ingredients are commonly available
- Consider prep and cook times realistically
- Make it accessible for home cooks
- Assign difficulty level: "easy" (simple ingredients, basic techniques), "medium" (moderate complexity), or "hard" (advanced techniques, many steps)
- INTELLIGENT SERVING SIZE: Determine appropriate servings based on the recipe type and context:
  * Individual items (ice cream sundae, midnight snack, single dessert) → 1 serving
  * Romantic/intimate meals (dinner for two, date night) → 2 servings  
  * Family meals (standard dinner, lunch) → 4 servings
  * Large gatherings (turkey roast, holiday feast, party food) → 6-8 servings
  * Appetizers/small plates → 4-6 servings
  * Consider the dish type, meal context, and typical portion expectations

Return ONLY the JSON object, no other text.
`;

/**
 * Retry mechanism with exponential backoff
 */
async function retryWithBackoff<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: Error;
  
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error as Error;
      
      // Check if it's a retryable error (503, 429, 500, 502, 504)
      const isRetryable = error instanceof Error && 
        (error.message.includes('503') || 
         error.message.includes('429') || 
         error.message.includes('500') ||
         error.message.includes('502') ||
         error.message.includes('504') ||
         error.message.includes('overloaded') ||
         error.message.includes('rate limit'));
      
      if (!isRetryable || attempt === maxRetries - 1) {
        throw lastError;
      }
      
      // Calculate delay with exponential backoff + jitter
      const delay = baseDelay * Math.pow(2, attempt) + Math.random() * 1000;
      console.log(`Attempt ${attempt + 1} failed, retrying in ${Math.round(delay)}ms...`);
      
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError!;
}

/**
 * Generate a complete recipe using Gemini with retry logic and fallback models
 */
export async function generateRecipe(options: RecipeGenerationOptions): Promise<GeneratedRecipe> {
  const { prompt, style, dietaryTags, servings = 4 } = options;
  
  // Build the prompt
  const fullPrompt = RECIPE_GENERATION_PROMPT
    .replace('{USER_PROMPT}', prompt)
    .replace('{STYLE}', style)
    .replace('{DIETARY_TAGS}', dietaryTags.join(', ') || 'none')
    .replace('{SERVINGS}', servings.toString());

  // Try models in order: Primary -> Fallback1 -> Fallback2
  const models = [geminiTextModel, textModelFallback1, textModelFallback2];
  const modelNames = [GEMINI_MODELS.TEXT_PRIMARY, GEMINI_MODELS.TEXT_FALLBACK_1, GEMINI_MODELS.TEXT_FALLBACK_2];
  
  let lastError: Error;
  
  for (let i = 0; i < models.length; i++) {
    const startTime = Date.now();
    
    try {
      console.log(`Trying model: ${modelNames[i]}`);
      
      const result = await models[i].generateContent(fullPrompt);
      const response = await result.response;
      const text = response.text();

      // Clean the response (remove markdown formatting if present)
      const cleanedText = text.replace(/```json\n?|\n?```/g, '').trim();
      
      // Parse the JSON response
      const recipe = JSON.parse(cleanedText) as GeneratedRecipe;
      
      console.log(`Success with model: ${modelNames[i]}`);
      
      // Log success telemetry and reset failure counter
      logGeminiRequest('text', modelNames[i], startTime, true);
      await recordTextSuccess();
      
      return recipe;
      
    } catch (error) {
      lastError = error as Error;
      const errorType = categorizeError(lastError);
      
      console.log(`Model ${modelNames[i]} failed:`, error instanceof Error ? error.message : 'Unknown error');
      
      // Log failure telemetry
      logGeminiRequest('text', modelNames[i], startTime, false, errorType, lastError.message);
      
      // Record quota failures for tracking
      if (isQuotaError(lastError)) {
        await recordTextFailure();
        logQuotaFailure('text', modelNames[i], false); // Text gen doesn't auto-disable
      }
      
      // If it's the last model, throw a user-friendly error
      if (i === models.length - 1) {
        // Create a user-friendly error message
        const isOverloaded = lastError.message.includes('overloaded') || lastError.message.includes('503');
        const isRateLimited = lastError.message.includes('429') || lastError.message.includes('rate limit');
        const isQuotaExceeded = lastError.message.includes('quota') || lastError.message.includes('Quota exceeded');
        
        if (isQuotaExceeded) {
          throw new Error('Daily API quota reached. Please try again tomorrow or upgrade your plan.');
        } else if (isOverloaded || isRateLimited) {
          throw new Error('Our AI service is experiencing high demand. Please try again in a few minutes.');
        } else {
          throw new Error('Recipe generation is temporarily unavailable. Please try again later.');
        }
      }
      
      // Wait a bit before trying the next model
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
  
  throw lastError!;
}

/**
 * Generate recipe with quota check and usage logging
 * Wraps generateRecipe with billing/monetization logic
 */
export async function generateRecipeWithQuotaCheck(
  userId: string,
  options: RecipeGenerationOptions
): Promise<GeneratedRecipe> {
  // 1. Check quota before generation
  const { quotaCheck, error: quotaError } = await checkQuota(userId);
  
  if (quotaError) {
    console.error('[RecipeGeneration] Quota check failed:', quotaError);
    throw new Error('Unable to check usage quota. Please try again.');
  }
  
  if (!quotaCheck) {
    throw new Error('Unable to verify usage quota. Please try again.');
  }
  
  if (!quotaCheck.allowed) {
    // Log quota limit hit for analytics
    logQuotaLimitHit(
      userId,
      'recipe',
      'unknown', // Will be enriched from entitlement
      quotaCheck.recipes_used,
      quotaCheck.recipes_quota
    );
    
    // Throw quota exceeded error to trigger paywall
    throw new QuotaExceededError(quotaCheck.reason || 'recipe_quota_exceeded', quotaCheck);
  }
  
  // 2. Generate recipe
  const recipe = await generateRecipe(options);
  
  // Audit log: Verify Gemini emits 'name' field in ingredients
  // TODO: Remove this audit log once ingredient structure is confirmed stable
  console.log('[RecipeGeneration] Gemini response audit:', JSON.stringify({
    title: recipe.title,
    ingredientsCount: recipe.ingredients?.length || 0,
    firstIngredient: recipe.ingredients?.[0] || null,
    ingredientFields: recipe.ingredients?.[0] ? Object.keys(recipe.ingredients[0]) : [],
  }, null, 2));

  // Debug logging removed - was causing fs module errors in React Native
  
  // 3. Log usage for billing (estimate token counts and cost)
  // Gemini doesn't always provide token counts, so we estimate based on text length
  const promptLength = options.prompt.length + (options.style?.length || 0);
  const responseLength = JSON.stringify(recipe).length;
  const estimatedInputTokens = Math.ceil(promptLength / 4); // ~4 chars/token
  const estimatedOutputTokens = Math.ceil(responseLength / 4);
  const costUsd = calculateRecipeCost(estimatedInputTokens, estimatedOutputTokens);
  
  // Log to usage_logs table
  await logUsage(userId, 'recipe_generated', {
    modelName: GEMINI_MODELS.TEXT_PRIMARY,
    inputTokens: estimatedInputTokens,
    outputTokens: estimatedOutputTokens,
    costUsd,
    style: options.style,
    dietaryTags: options.dietaryTags,
  });
  
  // Log telemetry event
  logRecipeCost(userId, GEMINI_MODELS.TEXT_PRIMARY, {
    input: estimatedInputTokens,
    output: estimatedOutputTokens,
  }, costUsd);
  
  return recipe;
}


/**
 * Enhanced error logging to capture full error structure
 */
function logDetailedError(error: any, context: string, modelName: string): void {
  console.error(`[${context}] Full error structure for ${modelName}:`, {
    message: error?.message,
    name: error?.name,
    code: error?.code,
    status: error?.status,
    statusCode: error?.statusCode,
    details: error?.details,
    stack: error?.stack,
    rawError: JSON.stringify(error, null, 2)
  });
}

/**
 * Helper to check if error is quota-related with enhanced detection
 */
function isQuotaError(error: Error): boolean {
  const msg = error.message.toLowerCase();
  
  // Log the full error structure for debugging
  logDetailedError(error, 'QuotaErrorCheck', 'unknown');
  
  // Check for explicit quota-related keywords
  const hasQuotaKeywords = (
    msg.includes('429') ||
    msg.includes('quota') ||
    msg.includes('rate limit') ||
    msg.includes('quota exceeded') ||
    msg.includes('resource has been exhausted')
  );
  
  // Check for HTTP status codes if available
  const hasQuotaStatus = (
    (error as any)?.status === 429 ||
    (error as any)?.statusCode === 429 ||
    (error as any)?.code === 429
  );
  
  const isQuota = hasQuotaKeywords || hasQuotaStatus;
  
  console.log(`[QuotaErrorCheck] Result: ${isQuota} (keywords: ${hasQuotaKeywords}, status: ${hasQuotaStatus})`);
  
  return isQuota;
}

/**
 * Check if error is quota-related for Flux API
 */
function isFluxQuotaError(error: Error): boolean {
  const msg = error.message.toLowerCase();
  
  return (
    msg.includes('429') ||
    msg.includes('rate limit') ||
    msg.includes('quota') ||
    msg.includes('credits') ||
    msg.includes('insufficient')
  );
}

/**
 * Helper to categorize error type with enhanced detection
 */
function categorizeError(error: Error): string {
  const msg = error.message.toLowerCase();
  const errorAny = error as any;
  
  // Check HTTP status codes first
  const status = errorAny?.status || errorAny?.statusCode || errorAny?.code;
  
  if (status === 429) {
    // Distinguish between rate limiting and quota exhaustion
    if (msg.includes('resource has been exhausted') || msg.includes('quota')) {
      return 'quota-exceeded';
    } else {
      return 'rate-limited';
    }
  }
  
  if (status === 403 || status === 402) {
    return 'permission-denied';
  }
  
  if (status === 503 || status === 500 || status === 502 || status === 504) {
    return 'service-unavailable';
  }
  
  // Fallback to message-based detection
  if (isQuotaError(error)) return 'quota-exceeded';
  if (msg.includes('503') || msg.includes('500') || msg.includes('502') || msg.includes('504')) {
    return 'service-unavailable';
  }
  if (msg.includes('timeout')) return 'timeout';
  if (msg.includes('permission') || msg.includes('unauthorized')) return 'permission-denied';
  
  return 'generation-failed';
}



/**
 * Generate a complete recipe with image using Gemini 2.5 Flash Image
 */
export async function generateCompleteRecipe(options: RecipeGenerationOptions): Promise<{
  recipe: GeneratedRecipe;
  imageUrl?: string;
  error?: string;
}> {
  try {
    // Generate the recipe text
    const recipe = await generateRecipe(options);
    
    // Generate image with Black Forest Labs Flux1.1 Pro
    // Note: No recipeId available yet since recipe hasn't been saved to database
    const imageResult = await generateRecipeImageWithFlux(recipe);
    
    return {
      recipe,
      imageUrl: imageResult.imageUrl,
      error: imageResult.error
    };
  } catch (error) {
    console.error('Complete recipe generation failed:', error);
    throw error;
  }
}

/**
 * Regenerate image for an existing recipe (retry after failure)
 * Checks quota state and updates recipe in database on success
 */
export async function regenerateRecipeImage(
  recipeId: string,
  recipe: GeneratedRecipe,
  userId: string
): Promise<{ 
  success: boolean; 
  imageUrl?: string; 
  error?: string;
  skipped?: boolean;
  reason?: string;
  nextRetryTime?: number;
}> {
  try {
    // 1. Check if image generation is currently allowed (API quota)
    const { allowed, reason, nextRetryTime } = await isImageGenerationAllowed();
    if (!allowed) {
      console.log(`[ImageRetry] Blocked by API quota: ${reason}`);
      return {
        success: false,
        skipped: true,
        reason: reason || 'quota-cooldown',
        nextRetryTime,
        error: `Image generation is temporarily unavailable. ${
          nextRetryTime ? `Retry available in ${Math.ceil((nextRetryTime - Date.now()) / 60000)} minutes` : ''
        }`,
      };
    }

    // 2. Check billing quota
    const { allowed: billingAllowed, reason: billingReason, error: quotaError } = await checkImageQuota(userId);
    if (quotaError) {
      console.error('[ImageRetry] Billing quota check failed:', quotaError);
    } else if (!billingAllowed) {
      return {
        success: false,
        skipped: true,
        reason: billingReason || 'billing_quota_exceeded',
        error: 'You have reached your monthly image generation limit. Upgrade for more!',
      };
    }

    // 3. Generate image
    const result = await generateRecipeImageWithFlux(recipe, userId, recipeId);
    
    if (result.success && result.imageUrl) {
      // 4. Update recipe in database with new image URL
      const { updateRecipe } = await import('./recipes');
      await updateRecipe(recipeId, { image_url: result.imageUrl });
      
      // 5. Log usage for billing
      const costUsd = calculateImageCost();
      await logUsage(userId, 'image_generated', {
        modelName: 'flux-pro-1.1',
        costUsd,
        recipeId,
      });
      
      console.log(`[ImageRetry] Successfully regenerated image for recipe ${recipeId}`);
      return result;
    }
    
    // Failed to generate
    return result;
  } catch (error) {
    console.error('[ImageRetry] Failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Image regeneration failed',
    };
  }
}

/**
 * Generate recipe image with billing quota check and usage logging
 * Image generation with Flux and monetization logic
 */
export async function generateRecipeImageWithQuotaCheck(
  userId: string,
  recipe: GeneratedRecipe
): Promise<{ 
  success: boolean; 
  imageUrl?: string; 
  error?: string;
  skipped?: boolean;
  reason?: string;
  nextRetryTime?: number;
}> {
  try {
    // 1. Check billing image quota
    const { allowed, reason, images_used, images_quota, error: quotaError } = await checkImageQuota(userId);
    
    if (quotaError) {
      console.error('[ImageGeneration] Billing quota check failed:', quotaError);
      // Don't block on quota check failure, allow image generation
    } else if (!allowed) {
      // Log quota limit hit for analytics
      logQuotaLimitHit(
        userId,
        'image',
        'unknown', // Will be enriched from entitlement
        images_used,
        images_quota
      );
      
      console.log(`[ImageGeneration] Billing quota exceeded: ${images_used}/${images_quota}`);
      
      return {
        success: false,
        skipped: true,
        reason: reason || 'image_quota_exceeded',
        error: `You've reached your monthly limit of ${images_quota} images. Upgrade for more!`,
      };
    }
    
    if (!quotaError && allowed) {
      await syncQuotaFromEntitlements();
    }
    
    // 2. Generate image
    // Note: No recipeId available in this context, only userId
    const result = await generateRecipeImageWithFlux(recipe, userId);
    
    // 3. Log usage if generation was successful (not skipped due to API quota)
    if (result.success && result.imageUrl) {
      const costUsd = calculateImageCost();
      
      // Log to usage_logs table
      await logUsage(userId, 'image_generated', {
        modelName: 'flux-pro-1.1',
        costUsd,
        recipeTitle: recipe.title,
      });
      
      // Log telemetry event
      logImageCost(userId, 'flux-pro-1.1', costUsd, true);
    }
    
    return result;
  } catch (error) {
    console.error('[ImageGeneration] Failed with error:', error);
    
    // Log failed image generation telemetry
    const costUsd = calculateImageCost();
    logImageCost(userId, 'flux-pro-1.1', costUsd, false);
    
    throw error;
  }
}

/**
 * Generate recipe image using Black Forest Labs Flux1.1 Pro (NEW IMPLEMENTATION)
 * This replaces the Gemini image generation with Flux for better quality and reliability
 * @param recipe The recipe object
 * @param userId User ID for storage (optional, for persistence)
 * @param recipeId Recipe ID for storage (optional, for persistence)
 */
export async function generateRecipeImageWithFlux(
  recipe: GeneratedRecipe,
  userId?: string,
  recipeId?: string
): Promise<{ 
  success: boolean; 
  imageUrl?: string; 
  error?: string;
  skipped?: boolean;
  reason?: string;
  nextRetryTime?: number;
}> {
  try {
    // Check if image generation is allowed (API quota state - separate from billing quota)
    const allowedCheck = await isImageGenerationAllowed();
    if (!allowedCheck.allowed) {
      const reason = allowedCheck.reason || 'quota-cooldown';
      console.log(`[Flux Image Generation] Skipped (API quota): ${reason}`);
      logImageGenerationSkipped(reason, allowedCheck.nextRetryTime);
      
      return {
        success: false,
        skipped: true,
        reason,
        nextRetryTime: allowedCheck.nextRetryTime,
        error: 'Image generation temporarily unavailable due to API limits',
      };
    }

    console.log('Generating image with Black Forest Labs Flux1.1 Pro...');
    
    // Use Flux for image generation
    const result = await generateFluxRecipeImage(recipe.title, recipe.style, userId, recipeId);
    
    if (result.success && result.imageUrl) {
      console.log('✅ Image generated successfully with Flux1.1 Pro');
      await recordImageSuccess();
      
      // Log successful image generation telemetry
      const costUsd = calculateImageCost();
      const userId = (await import('@stores')).useAuthStore.getState().user?.id;
      if (userId) {
        logImageCost(userId, 'flux-pro-1.1', costUsd, true);
      }
      
      return {
        success: true,
        imageUrl: result.imageUrl,
      };
    } else {
      console.log(`⚠️ Flux image generation failed: ${result.error}`);
      await recordImageFailure();
      
      // Log failed image generation telemetry
      const costUsd = calculateImageCost();
      const userId = (await import('@stores')).useAuthStore.getState().user?.id;
      if (userId) {
        logImageCost(userId, 'flux-pro-1.1', costUsd, false);
      }
      
      // Check if it's a quota-related error
      if (result.error && isFluxQuotaError(new Error(result.error))) {
        return {
          success: false,
          skipped: true,
          reason: 'flux-quota-error',
          error: 'Flux image generation quota exceeded',
        };
      }
      
      return {
        success: false,
        skipped: false,
        reason: 'flux-api-error',
        error: result.error || 'Flux image generation failed',
      };
    }
    
  } catch (error) {
    console.error('Flux recipe image generation error:', error);
    await recordImageFailure();
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}
