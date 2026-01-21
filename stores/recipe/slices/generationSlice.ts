/**
 * Generation Slice for Recipe Store
 * Handles recipe generation state and actions
 */

import {
  generateRecipeWithQuotaCheck,
  generateRecipeImageWithQuotaCheck,
  type GeneratedRecipe,
  type RecipeGenerationOptions,
} from '@services/recipeGeneration';
import { useAuthStore } from '@stores/authStore';
import { logTelemetry } from '@utils/telemetry';
import { log } from '../../../lib/logger';
import { type RecipeGenerationError, isRecipeGenerationError, extractRetryAfterSeconds } from '../../../lib/errors/recipe-generation';

const GENERATION_STEPS = ['Preparing ingredients...', 'Cooking...', 'Plating...', 'Taking photo...'];

const createLocalRecipePayload = (recipe: GeneratedRecipe, userId: string) => {
  const localId = `local_${userId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return {
    recipeWithLocalId: {
      ...recipe,
      localId,
    },
    localId,
  };
};

interface GenerationState {
  currentRecipe: GeneratedRecipe | null;
  generatedRecipes: GeneratedRecipe[];
  isGenerating: boolean;
  generationProgress: number;
  generationStep: string;
  originalRecipeId: string | null; // Track if current generation is a remix
  imageSkipped: boolean;
  imageSkipReason: string | null;
  imageRetryTime: number | null;
  error: string | null;
  quotaExceeded: { title: string; body: string; retryAfterSeconds?: number } | null;
  rateLimited: { title: string; body: string; retryAfterSeconds?: number } | null;
}

interface GenerationActions {
  generateRecipe: (options: RecipeGenerationOptions) => Promise<void>;
  generateRecipeWithImage: (options: RecipeGenerationOptions & { originalRecipeId?: string }) => Promise<void>;
  createManualRecipe: (recipeData: any) => Promise<void>;
  clearCurrentRecipe: () => void;
  clearError: () => void;
  setGenerationProgress: (progress: number, step: string) => void;
  saveGeneratedRecipe: (recipe: GeneratedRecipe) => void;
  // Selectors
  selectQuotaExceeded: () => GenerationState['quotaExceeded'];
  selectRateLimited: () => GenerationState['rateLimited'];
}

export type GenerationSlice = GenerationState & GenerationActions;

export function createGenerationSlice(
  set: any,
  get: any
): GenerationSlice {
  return {
    // State
    currentRecipe: null,
    generatedRecipes: [],
    isGenerating: false,
    generationProgress: 0,
    generationStep: '',
    originalRecipeId: null,
    imageSkipped: false,
    imageSkipReason: null,
    imageRetryTime: null,
    error: null,
    quotaExceeded: null,
    rateLimited: null,

    // Actions
    generateRecipe: async (options: RecipeGenerationOptions) => {
      set({
        isGenerating: true,
        generationProgress: 0,
        generationStep: GENERATION_STEPS[0],
        error: null,
        quotaExceeded: null,
        rateLimited: null,
        imageSkipped: false,
        imageSkipReason: null,
        imageRetryTime: null,
      });

      try {
        // Get user ID for quota check
        const user = useAuthStore.getState().user;
        if (!user) {
          throw new Error('You must be logged in to generate recipes');
        }

        // Step 1: Generate recipe with quota check (0-40% progress)
        set({ generationStep: GENERATION_STEPS[0] });
        const recipe = await generateRecipeWithQuotaCheck(user.id, options);

        set({
          currentRecipe: recipe,
          generationProgress: 40,
          generationStep: GENERATION_STEPS[1],
          error: null,
          quotaExceeded: null,
          rateLimited: null,
        });

        // Step 2: Enhance image prompt (40-60% progress)
        set({ generationStep: GENERATION_STEPS[2] });

        // Step 3: Generate infographic (60-90% progress) - Optional, non-blocking
        set({ generationStep: GENERATION_STEPS[3] });

        let imageUrl = '';
        let imageSkipped = false;
        let imageSkipReason: string | null = null;
        let imageRetryTime: number | null = null;

        try {
          // Use quota-checked image generation
          const infographicResult = await generateRecipeImageWithQuotaCheck(user.id, recipe);
          if (infographicResult.success && infographicResult.imageUrl) {
            imageUrl = infographicResult.imageUrl;
          } else {
            imageSkipped = infographicResult.skipped || false;
            imageSkipReason = infographicResult.reason || null;
            imageRetryTime = infographicResult.nextRetryTime || null;
          }
        } catch (imageError) {
          // Continue without image - recipe is still valid
        }

        const completeRecipe = {
          ...recipe,
          title: options.prompt, // Use user's original prompt as title
          imageUrl,
          prompt: options.prompt, // Include original prompt for reference
        };

        const { recipeWithLocalId, localId } = createLocalRecipePayload(completeRecipe, user.id);

        set({
          currentRecipe: recipeWithLocalId,
          generationProgress: 100,
          generationStep: 'Recipe generated successfully!',
          isGenerating: false,
          error: null,
          quotaExceeded: null,
          rateLimited: null,
          imageSkipped,
          imageSkipReason,
          imageRetryTime,
        });

        // Save to generated recipes list (history)
        get().saveGeneratedRecipe(recipeWithLocalId);

        // ALSO save to cookbook automatically when user generates a recipe
        get().saveRecipeToCookbook(recipeWithLocalId, localId);

        // Database save deferred to recipe-preview screen
      } catch (error) {
        // Handle error
        const e = error as any;
        let errorMessage: string;
        let errorStatus: number | undefined;

        // If it's a RecipeGenerationError, use its user-friendly message directly
        if (isRecipeGenerationError(error)) {
          const recipeError = error as RecipeGenerationError;
          errorStatus = recipeError.status;
          errorMessage = recipeError.message; // Already user-friendly from error creation
        } else {
          errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
          errorStatus = e?.status ?? 500;
        }

        // Get error code if it's a RecipeGenerationError
        const errorCode = isRecipeGenerationError(error) 
          ? (error as RecipeGenerationError).code 
          : undefined;

        log.error('Recipe generation failed', {
          errorMessage,
          errorStatus,
          errorCode,
          error: error instanceof Error ? error : String(error),
        });

        // Set specific states for quota/rate limit errors
        // Check error code FIRST (more specific than status)
        if (errorCode === 'quota-exceeded') {
          set({
            quotaExceeded: {
              title: 'Upgrade to Premium',
              body: 'You\'ve reached your free recipe limit. Upgrade to Premium to unlock unlimited recipes.',
              retryAfterSeconds: undefined,
            },
            error: null,
            isGenerating: false,
            generationProgress: 0,
            generationStep: '',
          });
        } else if (errorCode === 'rate-limited' || errorStatus === 429) {
          const retryAfterSeconds = extractRetryAfterSeconds(error);
          set({
            rateLimited: {
              title: 'Rate Limited',
              body: `You're generating too fast. Try again ${retryAfterSeconds ? `in ${Math.ceil(retryAfterSeconds / 60)} minutes` : 'in a minute'}.`,
              retryAfterSeconds,
            },
            error: null,
            isGenerating: false,
            generationProgress: 0,
            generationStep: '',
          });
        } else if (errorStatus === 402 || errorCode === 'billing-delinquent') {
          set({
            quotaExceeded: {
              title: 'Billing Issue',
              body: 'Please update your payment method to continue generating recipes.',
              retryAfterSeconds: undefined,
            },
            error: null,
            isGenerating: false,
            generationProgress: 0,
            generationStep: '',
          });
        } else {
          // Other errors
          set({
            error: errorMessage,
            quotaExceeded: null,
            rateLimited: null,
            isGenerating: false,
            generationProgress: 0,
            generationStep: '',
          });
        }

        // Propagate error with status/code for UI handling
        const errorWithStatus = new Error(errorMessage) as any;
        errorWithStatus.status = errorStatus;
        errorWithStatus.code = errorCode;

        throw errorWithStatus;
      }
    },

    generateRecipeWithImage: async (options: RecipeGenerationOptions & { originalRecipeId?: string }) => {
      set({
        isGenerating: true,
        generationProgress: 0,
        generationStep: GENERATION_STEPS[0],
        originalRecipeId: options.originalRecipeId || null,
        error: null,
        quotaExceeded: null,
        rateLimited: null,
        imageSkipped: false,
        imageSkipReason: null,
        imageRetryTime: null,
      });

      try {
        // Get user ID for quota check
        const user = useAuthStore.getState().user;
        if (!user) {
          throw new Error('You must be logged in to generate recipes');
        }

        // Step 1: Generate recipe with quota check (0-40% progress)
        set({ generationStep: GENERATION_STEPS[0] });
        const recipe = await generateRecipeWithQuotaCheck(user.id, options);

        set({
          currentRecipe: recipe,
          generationProgress: 40,
          generationStep: GENERATION_STEPS[1],
          error: null,
          quotaExceeded: null,
          rateLimited: null,
        });

        // Step 2: Enhance image prompt (40-60% progress)
        set({ generationStep: GENERATION_STEPS[2] });

        // Step 3: Generate infographic (60-90% progress) - Optional, non-blocking
        set({ generationStep: GENERATION_STEPS[3] });

        let imageUrl = '';
        let imageSkipped = false;
        let imageSkipReason: string | null = null;
        let imageRetryTime: number | null = null;

        // Only generate image if imageEnabled is true (default: true)
        if (options.imageEnabled !== false) {
          try {
            // Use quota-checked image generation
            const infographicResult = await generateRecipeImageWithQuotaCheck(user.id, recipe, options.imageStyle);
            if (infographicResult.success && infographicResult.imageUrl) {
              imageUrl = infographicResult.imageUrl;
            } else {
              imageSkipped = infographicResult.skipped || false;
              imageSkipReason = infographicResult.reason || null;
              imageRetryTime = infographicResult.nextRetryTime || null;
            }
          } catch (imageError) {
            // Continue without image - recipe is still valid
          }
        } else {
          // User disabled image generation
          imageSkipped = true;
          imageSkipReason = 'user-disabled';
        }

        const completeRecipe = {
          ...recipe,
          title: recipe.title, // ✅ Use AI-generated title
          imageUrl,
          prompt: options.prompt, // Keep original prompt for reference/context
        };

        const { recipeWithLocalId, localId: tempId } = createLocalRecipePayload(completeRecipe, user.id);

        set({
          currentRecipe: recipeWithLocalId,
          generationProgress: 100,
          generationStep: 'Recipe generated successfully!',
          isGenerating: false,
          error: null,
          quotaExceeded: null,
          rateLimited: null,
          originalRecipeId: null, // Clear after successful generation
          imageSkipped,
          imageSkipReason,
          imageRetryTime,
        });

        // Save to generated recipes list (history)
        get().saveGeneratedRecipe(recipeWithLocalId);

        // Save to cookbook with temp_id (optimistic)
        get().saveRecipeToCookbook(recipeWithLocalId, tempId);

        // Immediately attempt DB save (non-blocking)
        (async () => {
          if (!user) {
            log.error('[Sync] Cannot save draft: user not authenticated');
            return;
          }

          const dbId = await get().saveDraftToDb(recipeWithLocalId, tempId);
          if (dbId) {
            get().markDraftSynced(tempId, dbId);

            // Check if image is a temporary BFL URL and download/store it permanently
            if (imageUrl && (imageUrl.includes('bfl.ai') || imageUrl.includes('delivery-'))) {
              try {
                const { downloadAndStoreImage } = await import('@services/flux');
                const permanentUrl = await downloadAndStoreImage(imageUrl, user.id, dbId);

                if (permanentUrl) {
                  // Update recipe in DB with permanent URL
                  const { updateRecipe } = await import('@services/recipes');
                  await updateRecipe(dbId, { image_url: permanentUrl });

                  // Update local state with permanent URL
                  const currentRecipe = get().currentRecipe;
                  if (currentRecipe) {
                    set({ currentRecipe: { ...currentRecipe, imageUrl: permanentUrl } });
                  }
                } else {
                  log.warn('[ImageStorage] Failed to download and store image');
                }
              } catch (imageError) {
                log.error('[ImageStorage] Error storing image', { error: imageError });
                // Non-fatal - recipe already saved
              }
            }

            // If this is a remix, create the remix linkage
            if (options.originalRecipeId && dbId) {
              const { createRemix } = await import('@services/recipes');
              const success = await createRemix(options.originalRecipeId, dbId);
              if (!success) {
                log.warn('[Remix] Failed to link remix to original recipe');
              }
            }
          } else {
            // Failed - enqueue retry
            get().enqueueSyncRetry({
              temp_id: tempId,
              recipe: recipeWithLocalId,
              user_id: user.id,
              retry_count: 0,
              next_retry_at: Date.now() + 1000, // retry in 1s
            });
          }
        })();
      } catch (error) {
        // Handle error
        const e = error as any;
        let errorMessage: string;
        let errorStatus: number | undefined;

        // If it's a RecipeGenerationError, use its user-friendly message directly
        if (isRecipeGenerationError(error)) {
          const recipeError = error as RecipeGenerationError;
          errorStatus = recipeError.status;
          errorMessage = recipeError.message; // Already user-friendly from error creation
        } else {
          errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
          errorStatus = e?.status ?? 500;
        }

        // Get error code if it's a RecipeGenerationError
        const errorCode = isRecipeGenerationError(error) 
          ? (error as RecipeGenerationError).code 
          : undefined;

        log.error('Recipe generation failed', {
          errorMessage,
          errorStatus,
          errorCode,
          error: error instanceof Error ? error : String(error),
        });

        // Set specific states for quota/rate limit errors
        // Check error code FIRST (more specific than status)
        if (errorCode === 'quota-exceeded') {
          set({
            quotaExceeded: {
              title: 'Upgrade to Premium',
              body: 'You\'ve reached your free recipe limit. Upgrade to Premium to unlock unlimited recipes.',
              retryAfterSeconds: undefined,
            },
            error: null,
            isGenerating: false,
            originalRecipeId: null, // Clear on error
            generationProgress: 0,
            generationStep: '',
          });
        } else if (errorCode === 'rate-limited' || errorStatus === 429) {
          const retryAfterSeconds = extractRetryAfterSeconds(error);
          set({
            rateLimited: {
              title: 'Rate Limited',
              body: `You're generating too fast. Try again ${retryAfterSeconds ? `in ${Math.ceil(retryAfterSeconds / 60)} minutes` : 'in a minute'}.`,
              retryAfterSeconds,
            },
            error: null,
            isGenerating: false,
            originalRecipeId: null, // Clear on error
            generationProgress: 0,
            generationStep: '',
          });
        } else if (errorStatus === 402 || errorCode === 'billing-delinquent') {
          set({
            quotaExceeded: {
              title: 'Billing Issue',
              body: 'Please update your payment method to continue generating recipes.',
              retryAfterSeconds: undefined,
            },
            error: null,
            isGenerating: false,
            originalRecipeId: null, // Clear on error
            generationProgress: 0,
            generationStep: '',
          });
        } else {
          // Other errors
          set({
            error: errorMessage,
            quotaExceeded: null,
            rateLimited: null,
            isGenerating: false,
            originalRecipeId: null, // Clear on error
            generationProgress: 0,
            generationStep: '',
          });
        }

        // Propagate error with status/code for UI handling
        const errorWithStatus = new Error(errorMessage) as any;
        errorWithStatus.status = errorStatus;
        errorWithStatus.code = errorCode;

        throw errorWithStatus;
      }
    },

    createManualRecipe: async (recipeData: any) => {
      const user = useAuthStore.getState().user;
      if (!user) {
        throw new Error('User must be logged in to create recipes');
      }

      // Build GeneratedRecipe object from manual data
      const manualRecipe: GeneratedRecipe = {
        title: recipeData.title,
        description: recipeData.description || '',
        caption: recipeData.caption,
        prompt: recipeData.title, // Use title as prompt for manual recipes
        ingredients: recipeData.ingredients.map((ing: any) => ({
          name: ing.name,
          amount: ing.amount,
          unit: ing.unit,
        })),
        steps: recipeData.steps,
        style: recipeData.style,
        dietaryTags: recipeData.dietaryTags || [],
        difficulty: recipeData.difficulty,
        prepTime: recipeData.prepTime,
        cookTime: recipeData.cookTime,
        servings: recipeData.servings,
        mealType: recipeData.mealType,
        spiceLevel: recipeData.spiceLevel,
        courseType: recipeData.courseType,
        customTags: recipeData.customTags,
        imageUrl: '', // Manual recipes don't have generated images
        imagePrompt: '', // No image prompt for manual recipes
      };

      // Generate temp_id for sync tracking
      const tempId = `manual_${user.id}_${Date.now()}`;
      const manualRecipeWithLocalId = { ...manualRecipe, localId: tempId };

      // Save to cookbook (optimistic)
      get().saveRecipeToCookbook(manualRecipeWithLocalId, tempId);

      // Log telemetry
      logTelemetry('manual_recipe_created', { temp_id: tempId });

      // Immediately attempt DB save (non-blocking)
      (async () => {
        const dbId = await get().saveDraftToDb(manualRecipeWithLocalId, tempId);
        if (dbId) {
          get().markDraftSynced(tempId, dbId);
          logTelemetry('manual_recipe_synced', { temp_id: tempId, db_id: dbId });
        } else {
          // Failed - enqueue retry
          get().enqueueSyncRetry({
            temp_id: tempId,
            recipe: manualRecipeWithLocalId,
            user_id: user.id,
            retry_count: 0,
            next_retry_at: Date.now() + 1000,
          });
        }
      })();
    },

    clearCurrentRecipe: () => {
      set({ currentRecipe: null, originalRecipeId: null });
    },

    clearError: () => {
      set({ error: null, quotaExceeded: null, rateLimited: null });
    },

    setGenerationProgress: (progress: number, step: string) => {
      set({
        generationProgress: progress,
        generationStep: step,
      });
    },

    saveGeneratedRecipe: (recipe: GeneratedRecipe) => {
      const { generatedRecipes } = get();
      const updatedRecipes = [recipe, ...generatedRecipes.slice(0, 9)]; // Keep only last 10
      set({ generatedRecipes: updatedRecipes });
    },

    // Selectors
    selectQuotaExceeded: () => get().quotaExceeded,
    selectRateLimited: () => get().rateLimited,
  };
}
