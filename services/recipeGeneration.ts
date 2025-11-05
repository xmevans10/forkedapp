import { 
  geminiTextModel, 
  textModelFallback1, 
  textModelFallback2,
} from './gemini';
import { generateRecipeImage as generateFluxRecipeImage } from './flux';
import { GEMINI_MODELS } from '@constants/config';
import { RECIPE_GENERATION_PROMPT } from '@constants/recipePrompts';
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
  logUsage, 
  calculateRecipeCost, 
  calculateImageCost,
} from './billing';
import { sanitizeInput, containsPromptInjection, sanitizeRecipe, containsSensitiveModelOutput } from '@utils';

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
  imageStyle?: string;
  dietaryTags: string[];
  servings?: number;
  timeTarget?: number;
  imageEnabled?: boolean;
}

// Dietary tags for filtering
export const DIETARY_TAGS: DietaryTag[] = [
  { id: 'vegan', name: 'Vegan', description: 'No animal products' },
  { id: 'vegetarian', name: 'Vegetarian', description: 'No meat or fish' },
  { id: 'gluten-free', name: 'Gluten-Free', description: 'No gluten-containing ingredients' },
  { id: 'dairy-free', name: 'Dairy-Free', description: 'No dairy products' },
  { id: 'nut-free', name: 'Nut-Free', description: 'No tree nuts or peanuts' },
  { id: 'low-carb', name: 'Low-Carb', description: 'Reduced carbohydrates' },
];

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
      
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError!;
}

/**
 * Generate a complete recipe using Gemini with retry logic and fallback models
 */
export async function generateRecipe(options: RecipeGenerationOptions): Promise<GeneratedRecipe> {
  const { prompt, imageStyle, dietaryTags, servings = 4, timeTarget, imageEnabled = true } = options;

  const sanitizedPrompt = sanitizeInput(prompt, 600);
  if (!sanitizedPrompt) {
    throw new Error('Prompt is empty or invalid after sanitization.');
  }

  if (containsPromptInjection(prompt)) {
    throw new Error('Prompt contains unsupported instructions.');
  }

  const sanitizedImageStyle = sanitizeInput(imageStyle ?? 'professional', 40) || 'professional';

  console.log('[RecipeGeneration] generateRecipe called', { promptLength: sanitizedPrompt.length, servings });
  
  // Build the prompt - use imageStyle or default to 'professional' for the style field
  const styleForPrompt = sanitizedImageStyle;
  console.log('[RecipeGeneration] Building prompt with style:', styleForPrompt);
  
  // Build additional context based on time target
  let timeContext = '';
  if (timeTarget) {
    if (timeTarget === 10) timeContext = 'Quick 10-minute recipe';
    else if (timeTarget === 20) timeContext = 'Easy 20-minute recipe';
    else if (timeTarget === 30) timeContext = 'Standard 30-minute recipe';
    else if (timeTarget === 45) timeContext = '45+ minute recipe for complex flavors';
  }
  
  const fullPrompt = RECIPE_GENERATION_PROMPT
    .replace('{USER_PROMPT}', timeContext ? `${sanitizedPrompt}. Time constraint: ${timeContext}` : sanitizedPrompt)
    .replace('{STYLE}', styleForPrompt)
    .replace('{DIETARY_TAGS}', dietaryTags.join(', ') || 'none')
    .replace('{SERVINGS}', servings.toString());

  // Try models in order: Primary -> Fallback1 -> Fallback2
  const models = [geminiTextModel, textModelFallback1, textModelFallback2];
  const modelNames = [GEMINI_MODELS.TEXT_PRIMARY, GEMINI_MODELS.TEXT_FALLBACK_1, GEMINI_MODELS.TEXT_FALLBACK_2];
  
  let lastError: Error;
  
  console.log('[RecipeGeneration] Attempting recipe generation with prompt length:', fullPrompt.length);
  
  for (let i = 0; i < models.length; i++) {
    const startTime = Date.now();
    console.log(`[RecipeGeneration] Trying model ${i + 1}/${models.length}: ${modelNames[i]}`);
    
    try {
      console.log(`[RecipeGeneration] Calling Gemini API for model ${modelNames[i]}`);
      const result = await models[i].generateContent(fullPrompt);
      const response = await result.response;
      const text = response.text();

      console.log(`[RecipeGeneration] Got response from ${modelNames[i]}, text length:`, text.length);

      // Clean the response (remove markdown formatting if present)
      const cleanedText = text.replace(/```json\n?|\n?```/g, '').trim();
      
      // Parse the JSON response
      console.log(`[RecipeGeneration] Parsing JSON response from ${modelNames[i]}`);
      const parsedRecipe = JSON.parse(cleanedText) as GeneratedRecipe;
      const sanitizedRecipe = sanitizeRecipe(parsedRecipe) as GeneratedRecipe;

      sanitizedRecipe.prompt = sanitizedPrompt;
      sanitizedRecipe.title = sanitizeInput(sanitizedRecipe.title ?? '', 120) || 'Untitled Recipe';
      sanitizedRecipe.description = sanitizeInput(sanitizedRecipe.description ?? '', 1600);
      sanitizedRecipe.caption = sanitizedRecipe.caption
        ? sanitizeInput(sanitizedRecipe.caption, 200)
        : undefined;
      sanitizedRecipe.imagePrompt = sanitizedRecipe.imagePrompt
        ? sanitizeInput(sanitizedRecipe.imagePrompt, 600)
        : undefined;
      sanitizedRecipe.style = sanitizeInput(sanitizedRecipe.style ?? sanitizedImageStyle, 60) || sanitizedImageStyle;
      sanitizedRecipe.mealType = sanitizedRecipe.mealType
        ? sanitizeInput(String(sanitizedRecipe.mealType), 60)
        : undefined;
      sanitizedRecipe.spiceLevel = sanitizedRecipe.spiceLevel
        ? sanitizeInput(String(sanitizedRecipe.spiceLevel), 60)
        : undefined;
      sanitizedRecipe.courseType = sanitizedRecipe.courseType
        ? sanitizeInput(String(sanitizedRecipe.courseType), 60)
        : undefined;
      sanitizedRecipe.dietaryTags = (sanitizedRecipe.dietaryTags || [])
        .map(tag => sanitizeInput(String(tag), 50))
        .filter(Boolean);
      sanitizedRecipe.customTags = (sanitizedRecipe.customTags || [])
        .map(tag => sanitizeInput(String(tag), 50))
        .filter(Boolean);
      sanitizedRecipe.ingredients = (sanitizedRecipe.ingredients || [])
        .slice(0, 50)
        .map(ingredient => ({
          name: sanitizeInput(ingredient?.name ?? '', 120) || 'ingredient',
          amount: sanitizeInput(ingredient?.amount ?? '', 60),
          unit: ingredient?.unit ? sanitizeInput(String(ingredient.unit), 40) : undefined,
        }))
        .filter(ingredient => ingredient.name.length > 0);
      sanitizedRecipe.steps = (sanitizedRecipe.steps || [])
        .slice(0, 50)
        .map(step => sanitizeInput(step ?? '', 600))
        .filter(Boolean);

      const suspiciousFields = findSensitiveRecipeFields(sanitizedRecipe);
      if (suspiciousFields.length > 0) {
        console.warn('[RecipeGeneration] Sensitive content detected in model output', { suspiciousFields });
        throw new Error('Recipe generation returned disallowed content. Please try another prompt.');
      }

      console.log(`[RecipeGeneration] Successfully parsed recipe from ${modelNames[i]}:`, { title: sanitizedRecipe.title });
      
      // Log success telemetry and reset failure counter
      logGeminiRequest('text', modelNames[i], startTime, true);
      await recordTextSuccess();
      
      return sanitizedRecipe;
      
    } catch (error) {
      lastError = error as Error;
      const errorType = categorizeError(lastError);
      console.error(`[RecipeGeneration] Model ${modelNames[i]} failed:`, {
        error: lastError.message,
        errorType,
        attempt: i + 1,
        totalAttempts: models.length,
      });
      
      // Log failure telemetry
      logGeminiRequest('text', modelNames[i], startTime, false, errorType, lastError.message);
      
      // Record quota failures for tracking
      if (isQuotaError(lastError)) {
        await recordTextFailure();
        logQuotaFailure('text', modelNames[i], false); // Text gen doesn't auto-disable
      }
      
      // If it's the last model, throw a user-friendly error
      if (i === models.length - 1) {
        console.error('[RecipeGeneration] All models failed, throwing user-friendly error');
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
      console.log(`[RecipeGeneration] Waiting before trying next model (attempt ${i + 1}/${models.length})`);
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
  const safeImageStyle = sanitizeInput(options.imageStyle ?? 'professional', 40) || 'professional';
  const generationOptions: RecipeGenerationOptions = {
    ...options,
    imageStyle: safeImageStyle,
  };

  console.log('[RecipeGeneration] generateRecipeWithQuotaCheck called', { 
    userId, 
    promptLength: sanitizeInput(options.prompt, 600).length, 
    imageStyle: safeImageStyle 
  });
  
  // 1. Check user recipe quota
  const { checkRecipeQuota, recordRecipeGeneration } = await import('./userQuota');
  console.log('[RecipeGeneration] Checking recipe quota for user:', userId);
  const quotaCheck = await checkRecipeQuota(userId);
  console.log('[RecipeGeneration] Quota check result:', quotaCheck);

  if (!quotaCheck.canGenerate && quotaCheck.reason === 'quota_exceeded') {
    console.error('[RecipeGeneration] Quota exceeded for user:', userId);
    // Throw error - paywall will be triggered at component level via Superwall placement
    throw new Error('Daily recipe limit reached. Upgrade to Pro for unlimited access.');
  }

  // Generate recipe
  console.log('[RecipeGeneration] Starting recipe generation', {
    dietaryTags: generationOptions.dietaryTags,
    imageStyle: safeImageStyle,
    servings: generationOptions.servings ?? 4,
    timeTarget: generationOptions.timeTarget,
    imageEnabled: generationOptions.imageEnabled,
  });
  const recipe = await generateRecipe(generationOptions);
  console.log('[RecipeGeneration] Recipe generated successfully:', { title: recipe.title, ingredientsCount: recipe.ingredients.length });

  // Record the generation for quota tracking (only for free users)
  console.log('[RecipeGeneration] Recording recipe generation for quota tracking');
  await recordRecipeGeneration(userId);
  
  // Audit log (dev only): Verify Gemini emits 'name' field in ingredients
  // Removed for production
  
  // 3. Log usage for billing (estimate token counts and cost)
  // Gemini doesn't always provide token counts, so we estimate based on text length
  const sanitizedPromptLength = recipe.prompt?.length ?? sanitizeInput(options.prompt, 600).length;
  const promptLength = sanitizedPromptLength + (safeImageStyle.length || 0);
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
    imageStyle: safeImageStyle,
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
 * Identify suspicious fields in generated recipe content.
 */
function findSensitiveRecipeFields(recipe: GeneratedRecipe): string[] {
  const suspicious: string[] = [];

  const checkField = (value: string | undefined | null, field: string) => {
    if (value && containsSensitiveModelOutput(value)) {
      suspicious.push(field);
    }
  };

  checkField(recipe.title, 'title');
  checkField(recipe.description, 'description');
  checkField(recipe.caption, 'caption');
  checkField(recipe.imagePrompt, 'imagePrompt');
  checkField(recipe.style, 'style');
  checkField(recipe.prompt, 'prompt');
  checkField(recipe.mealType as string | undefined, 'mealType');
  checkField(recipe.spiceLevel as string | undefined, 'spiceLevel');
  checkField(recipe.courseType as string | undefined, 'courseType');

  (recipe.dietaryTags || []).forEach((tag, index) => checkField(tag, `dietaryTags[${index}]`));
  (recipe.customTags || []).forEach((tag, index) => checkField(tag, `customTags[${index}]`));

  (recipe.ingredients || []).forEach((ingredient, index) => {
    checkField(ingredient?.name, `ingredients[${index}].name`);
    checkField(ingredient?.amount, `ingredients[${index}].amount`);
    if (ingredient?.unit) {
      checkField(ingredient.unit, `ingredients[${index}].unit`);
    }
  });

  (recipe.steps || []).forEach((step, index) => {
    checkField(step, `steps[${index}]`);
  });

  return suspicious;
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
  if (__DEV__) { logDetailedError(error, "QuotaErrorCheck", "unknown"); }
  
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
  
  if (__DEV__) {
  }
  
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

    // 2. Generate image (billing quota checks removed)
    const result = await generateRecipeImageWithFlux(recipe, userId, recipeId);
    
    if (result.success && result.imageUrl) {
      // 4. Update recipe in database with new image URL
      const { updateRecipe } = await import('./recipes');
      await updateRecipe(recipeId, { image_url: result.imageUrl });
      
      // Usage logging moved to Flux layer to avoid duplication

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
  recipe: GeneratedRecipe,
  imageStyle: string = 'professional'
): Promise<{ 
  success: boolean; 
  imageUrl?: string; 
  error?: string;
  skipped?: boolean;
  reason?: string;
  nextRetryTime?: number;
}> {
  try {
    // Generate image (quota checks removed)
    // Note: No recipeId available in this context, only userId
    const result = await generateRecipeImageWithFlux(recipe, userId, undefined, imageStyle);
    
    // Log billing for successful image generation (single point of logging)
    if (result.success && userId) {
      const costUsd = calculateImageCost();
      await logUsage(userId, 'image_generated', {
        modelName: 'flux-pro-1.1',
        costUsd,
      });
      
      logImageCost(userId, 'flux-pro-1.1', {}, costUsd);
    }
    
    return result;
  } catch (error) {
    console.error('[ImageGeneration] Failed with error:', error);
    
    // Telemetry handled by callers
    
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
  recipeId?: string,
  imageStyle: string = 'professional'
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
      logImageGenerationSkipped(reason, allowedCheck.nextRetryTime);
      
      return {
        success: false,
        skipped: true,
        reason,
        nextRetryTime: allowedCheck.nextRetryTime,
        error: 'Image generation temporarily unavailable due to API limits',
      };
    }

    
    // Use Flux for image generation
    const safeTitle = sanitizeInput(recipe.title ?? 'Recipe', 120) || 'Recipe';
    const safeRecipeStyle = sanitizeInput(recipe.style ?? 'comfort', 40) || 'comfort';
    const safeImageStyle = sanitizeInput(imageStyle, 40) || safeRecipeStyle || 'professional';
    const result = await generateFluxRecipeImage(safeTitle, safeRecipeStyle, userId, recipeId, safeImageStyle);
    
    if (result.success && result.imageUrl) {
      await recordImageSuccess();
      
      // Telemetry for cost is handled by wrapper functions to avoid duplication
      
      return {
        success: true,
        imageUrl: result.imageUrl,
      };
    } else {
      await recordImageFailure();
      
      // Telemetry for cost is handled by wrapper functions to avoid duplication
      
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
