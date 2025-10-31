import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  generateRecipeWithQuotaCheck,
  generateRecipeImageWithQuotaCheck,
  type GeneratedRecipe,
  type RecipeGenerationOptions,
  RECIPE_STYLES,
  DIETARY_TAGS,
} from '@services/recipeGeneration';
import { insertDraftRecipe } from '@services/recipes';
import { useAuthStore } from '@stores/authStore';
import type { RecipeInsert } from '../types/database';

// Sync queue types
interface PendingSyncItem {
  temp_id: string;
  recipe: GeneratedRecipe;
  user_id: string;
  retry_count: number;
  next_retry_at: number; // timestamp
}

interface LocalRecipeMetadata {
  temp_id: string;
  db_id?: string;
  sync_state: 'pending' | 'synced' | 'error';
}

interface QuarantinedRecipe {
  recipe: any;
  errors: string[];
  timestamp: number;
  temp_id?: string;
}

/**
 * Deduplicates saved recipes by db_id and temp_id
 * Keeps the most recent entry when duplicates are found
 * Returns cleaned array with duplicates removed
 */
function deduplicateSavedRecipes(recipes: any[]): { cleaned: any[]; duplicatesRemoved: number } {
  const seenByDbId = new Map<string, { index: number; recipe: any }>();
  const seenByTempId = new Map<string, { index: number; recipe: any }>();
  let duplicatesRemoved = 0;

  // Build maps tracking first occurrence
  recipes.forEach((recipe, index) => {
    const dbId = (recipe as any).db_id;
    const tempId = (recipe as any).temp_id;

    if (dbId) {
      if (seenByDbId.has(dbId)) {
        // Duplicate found - keep the most recent one (later index wins)
        duplicatesRemoved++;
      }
      seenByDbId.set(dbId, { index, recipe });
    }

    if (tempId) {
      if (seenByTempId.has(tempId)) {
        // Duplicate found - keep the most recent one (later index wins)
        duplicatesRemoved++;
      }
      seenByTempId.set(tempId, { index, recipe });
    }
  });

  // Build cleaned array using the maps (each map keeps latest entry for its key)
  const cleaned: any[] = [];
  const seenKeys = new Set<string>();

  seenByDbId.forEach((value) => {
    const key = `db_${value.recipe.db_id}`;
    if (!seenKeys.has(key)) {
      cleaned.push(value.recipe);
      seenKeys.add(key);
    }
  });

  seenByTempId.forEach((value) => {
    const key = `temp_${value.recipe.temp_id}`;
    if (!seenKeys.has(key)) {
      cleaned.push(value.recipe);
      seenKeys.add(key);
    }
  });

  return { cleaned, duplicatesRemoved };
}

interface RecipeState {
  // Recipe data
  currentRecipe: GeneratedRecipe | null;
  generatedRecipes: GeneratedRecipe[];
  savedRecipes: (GeneratedRecipe & Partial<LocalRecipeMetadata>)[]; // Cookbook/saved recipes with metadata
  likedRecipeIds: string[]; // IDs of liked recipes
  syncQueue: PendingSyncItem[]; // Pending DB sync queue
  quarantinedRecipes: QuarantinedRecipe[]; // Invalid recipes that failed validation

  // Generation state
  isGenerating: boolean;
  generationProgress: number;
  generationStep: string;

  // Image generation state
  imageSkipped: boolean;
  imageSkipReason: string | null;
  imageRetryTime: number | null;

  // Error state
  error: string | null;

  // Actions
  generateRecipe: (options: RecipeGenerationOptions) => Promise<void>;
  generateRecipeWithImage: (options: RecipeGenerationOptions & { originalRecipeId?: string }) => Promise<void>;
  createManualRecipe: (recipeData: any) => Promise<void>;
  clearCurrentRecipe: () => void;
  clearError: () => void;
  setGenerationProgress: (progress: number, step: string) => void;
  saveGeneratedRecipe: (recipe: GeneratedRecipe) => void;
  
  // Cookbook actions
  saveRecipeToCookbook: (recipe: GeneratedRecipe, tempId?: string) => void;
  removeRecipeFromCookbook: (recipeId: string) => void;
  isRecipeInCookbook: (recipeId: string) => boolean;
  
  // Sync actions
  saveDraftToDb: (recipe: GeneratedRecipe, tempId: string) => Promise<string | null>;
  markDraftSynced: (tempId: string, dbId: string) => void;
  enqueueSyncRetry: (item: PendingSyncItem) => void;
  processSyncQueue: () => Promise<void>;
  clearFailedSyncQueue: () => void;
  
  // Social actions
  toggleLikeRecipe: (recipeId: string) => void;
  isRecipeLiked: (recipeId: string) => boolean;
  
  // Migration actions
  migrateLocalToDb: () => Promise<{ migrated: number; failed: number }>;
}

// Recipe generation steps for progress tracking
const GENERATION_STEPS = [
  'Analyzing your request...',
  'Crafting the perfect recipe with GPT-4o-mini...',
  'Building infographic layout...',
  'Generating infographic with Gemini 2.5 Image...',
  'Finalizing recipe details...',
];

// Helper function to convert GeneratedRecipe to RecipeInsert
const convertToRecipeInsert = (recipe: GeneratedRecipe, userId: string): RecipeInsert => {
  // Validate and normalize difficulty field
  const validDifficulties = ['easy', 'medium', 'hard'] as const;
  let difficulty: 'easy' | 'medium' | 'hard' | null = null;
  if (recipe.difficulty && validDifficulties.includes(recipe.difficulty as any)) {
    difficulty = recipe.difficulty as 'easy' | 'medium' | 'hard';
  }

  return {
    user_id: userId,
    title: recipe.title,
    prompt: recipe.prompt || recipe.title,
    description: recipe.description,
    caption: recipe.caption || null,
    image_url: recipe.imageUrl || null,
    // Transform ingredients: already in correct {name, amount, unit?} format
    ingredients: recipe.ingredients.map((ing) => ({
      name: ing.name,
      amount: ing.amount,
      unit: ing.unit,
    })),
    // Transform steps: string[] → {step, instruction, duration}
    steps: recipe.steps.map((step, idx) => ({
      step: idx + 1,
      instruction: step,
      duration: undefined,
    })),
    style: recipe.style || null,
    dietary_tags: recipe.dietaryTags || [],
    difficulty,
    prep_time: recipe.prepTime || null,
    cook_time: recipe.cookTime || null,
    servings: recipe.servings || null,
    meal_type: recipe.mealType || null,
    spice_level: recipe.spiceLevel || null,
    course_type: recipe.courseType || null,
    custom_tags: recipe.customTags || [],
    is_public: false, // Save as draft by default - user can publish later
  };
};

export const useRecipeStore = create<RecipeState>()(
  persist(
    (set, get) => ({
      // Initial state
      currentRecipe: null,
      generatedRecipes: [],
      savedRecipes: [],
      likedRecipeIds: [],
      syncQueue: [],
      quarantinedRecipes: [],
      isGenerating: false,
      generationProgress: 0,
      generationStep: '',
      imageSkipped: false,
      imageSkipReason: null,
      imageRetryTime: null,
      error: null,

      // Actions
      generateRecipe: async (options: RecipeGenerationOptions) => {
        set({
          isGenerating: true,
          generationProgress: 0,
          generationStep: GENERATION_STEPS[0],
          error: null,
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

          set({
            currentRecipe: completeRecipe,
            generationProgress: 100,
            generationStep: 'Recipe generated successfully!',
            isGenerating: false,
            imageSkipped,
            imageSkipReason,
            imageRetryTime,
          });

          // Save to generated recipes list (history)
          get().saveGeneratedRecipe(completeRecipe);
          
          // ALSO save to cookbook automatically when user generates a recipe
          // Generate a temp id to ensure a stable key before DB sync
          const tempIdAuto = `${user?.id}_${Date.now()}`;
          get().saveRecipeToCookbook(completeRecipe, tempIdAuto);

          // Database save deferred to recipe-preview screen

        } catch (error) {
          // Handle error
          console.error('Recipe generation failed:', error);
          set({
            error: error instanceof Error ? error.message : 'Unknown error occurred',
            isGenerating: false,
            generationProgress: 0,
            generationStep: '',
          });
        }
      },

      generateRecipeWithImage: async (options: RecipeGenerationOptions & { originalRecipeId?: string }) => {
        set({
          isGenerating: true,
          generationProgress: 0,
          generationStep: GENERATION_STEPS[0],
          error: null,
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

          const completeRecipe = {
            ...recipe,
            title: recipe.title, // ✅ Use AI-generated title
            imageUrl,
            prompt: options.prompt, // Keep original prompt for reference/context
          };

          // Generate temp_id for sync tracking
          // (user already available from earlier check)
          const tempId = `${user?.id}_${Date.now()}`;

          set({
            currentRecipe: completeRecipe,
            generationProgress: 100,
            generationStep: 'Recipe generated successfully!',
            isGenerating: false,
            imageSkipped,
            imageSkipReason,
            imageRetryTime,
          });

          // Save to generated recipes list (history)
          get().saveGeneratedRecipe(completeRecipe);
          
          // Save to cookbook with temp_id (optimistic)
          get().saveRecipeToCookbook(completeRecipe, tempId);

          // Immediately attempt DB save (non-blocking)
          (async () => {
            if (!user) {
              console.error('[Sync] Cannot save draft: user not authenticated');
              return;
            }

            const dbId = await get().saveDraftToDb(completeRecipe, tempId);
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
                    console.warn('[ImageStorage] Failed to download and store image');
                  }
                } catch (imageError) {
                  console.error('[ImageStorage] Error storing image:', imageError);
                  // Non-fatal - recipe already saved
                }
              }
              
              // If this is a remix, create the remix linkage
              if (options.originalRecipeId && dbId) {
                const { createRemix } = await import('@services/recipes');
                const success = await createRemix(options.originalRecipeId, dbId);
                if (success) {
                } else {
                  console.warn('[Remix] Failed to link remix to original recipe');
                }
              }
            } else {
              // Failed - enqueue retry
              get().enqueueSyncRetry({
                temp_id: tempId,
                recipe: completeRecipe,
                user_id: user.id,
                retry_count: 0,
                next_retry_at: Date.now() + 1000, // retry in 1s
              });
            }
          })();

        } catch (error) {
          // Handle error
          console.error('Recipe generation failed:', error);
          set({
            error: error instanceof Error ? error.message : 'Unknown error occurred',
            isGenerating: false,
            generationProgress: 0,
            generationStep: '',
          });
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

        // Save to cookbook (optimistic)
        get().saveRecipeToCookbook(manualRecipe, tempId);

        // Log telemetry
        const { logTelemetry } = await import('@utils/telemetry');
        logTelemetry('manual_recipe_created', { temp_id: tempId });

        // Immediately attempt DB save (non-blocking)
        (async () => {
          const dbId = await get().saveDraftToDb(manualRecipe, tempId);
          if (dbId) {
            get().markDraftSynced(tempId, dbId);
            logTelemetry('manual_recipe_synced', { temp_id: tempId, db_id: dbId });
          } else {
            // Failed - enqueue retry
            get().enqueueSyncRetry({
              temp_id: tempId,
              recipe: manualRecipe,
              user_id: user.id,
              retry_count: 0,
              next_retry_at: Date.now() + 1000,
            });
          }
        })();
      },

      clearCurrentRecipe: () => {
        set({ currentRecipe: null });
      },

      clearError: () => {
        set({ error: null });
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

      // Cookbook actions
      saveRecipeToCookbook: (recipe: GeneratedRecipe, tempId?: string) => {
        const { savedRecipes } = get();
        const dbId = (recipe as any).db_id || (recipe as any).id || undefined;
        const key = dbId || tempId;
        if (!key) {
          return;
        }
        const exists = savedRecipes.some((r: any) => (dbId && r.db_id === dbId) || (tempId && r.temp_id === tempId));
        if (exists) return;
        const recipeWithMetadata = {
          ...recipe,
          db_id: dbId,
          temp_id: tempId,
          sync_state: 'pending' as const,
        } as any;
        set({ savedRecipes: [...savedRecipes, recipeWithMetadata] });
      },

      removeRecipeFromCookbook: (id: string) => {
        const { savedRecipes } = get();
        set({ savedRecipes: savedRecipes.filter((r: any) => r.db_id !== id && r.temp_id !== id) });
      },

      isRecipeInCookbook: (id: string) => {
        const { savedRecipes } = get();
        return savedRecipes.some((r: any) => r.db_id === id || r.temp_id === id);
      },

      // Sync actions
      saveDraftToDb: async (recipe: GeneratedRecipe, tempId: string) => {
        const user = useAuthStore.getState().user;
        if (!user) {
          console.error('[Sync] Cannot save draft: user not authenticated');
          return null;
        }

        try {
          const recipeInsert = convertToRecipeInsert(recipe, user.id);
          // Pass client_temp_id for idempotent upserts
          const dbRecipe = await insertDraftRecipe(user.id, recipeInsert, tempId);
          
          if (dbRecipe?.id) {
            // Track success telemetry
            const { logTelemetry } = await import('@utils/telemetry');
            logTelemetry('recipe_draft_inserted', { id: dbRecipe.id, temp_id: tempId });
            return dbRecipe.id;
          }
          return null;
        } catch (error) {
          console.error('[Telemetry] recipe_draft_sync_failed', { error, temp_id: tempId });
          const { logTelemetry } = await import('@utils/telemetry');
          logTelemetry('recipe_draft_sync_failed', { 
            error: error instanceof Error ? error.message : String(error), 
            temp_id: tempId 
          });
          return null;
        }
      },

      markDraftSynced: (tempId: string, dbId: string) => {
        const { savedRecipes } = get();
        const updated = savedRecipes.map((r) => 
          r.temp_id === tempId 
            ? { ...r, db_id: dbId, sync_state: 'synced' as const }
            : r
        );
        set({ savedRecipes: updated });
      },

      enqueueSyncRetry: (item: PendingSyncItem) => {
        const { syncQueue } = get();
        // Dedupe: only add if not already in queue
        if (!syncQueue.some(i => i.temp_id === item.temp_id)) {
          set({ syncQueue: [...syncQueue, item] });
        }
      },

      processSyncQueue: async () => {
        const { syncQueue } = get();
        const now = Date.now();
        
        for (const item of syncQueue) {
          if (item.next_retry_at > now) continue; // not ready yet
          if (item.retry_count >= 5) {
            continue;
          }
          
          
          const dbId = await get().saveDraftToDb(item.recipe, item.temp_id);
          if (dbId) {
            // Success - remove from queue
            get().markDraftSynced(item.temp_id, dbId);
            set({ 
              syncQueue: syncQueue.filter(i => i.temp_id !== item.temp_id) 
            });
          } else {
            // Failed - update retry schedule
            const backoff = Math.pow(2, item.retry_count) * 1000; // 1s, 2s, 4s, 8s, 16s
            const updated = syncQueue.map(i =>
              i.temp_id === item.temp_id
                ? { ...i, retry_count: i.retry_count + 1, next_retry_at: now + backoff }
                : i
            );
            set({ syncQueue: updated });
          }
        }
      },

      clearFailedSyncQueue: () => {
        const { logTelemetry } = require('@utils/telemetry');
        const { syncQueue } = get();
        logTelemetry('sync_queue_cleared', { count: syncQueue.length });
        set({ syncQueue: [] });
      },

      // Social actions
      toggleLikeRecipe: (recipeId: string) => {
        const { likedRecipeIds } = get();
        if (likedRecipeIds.includes(recipeId)) {
          // Unlike
          set({ likedRecipeIds: likedRecipeIds.filter(id => id !== recipeId) });
        } else {
          // Like
          set({ likedRecipeIds: [...likedRecipeIds, recipeId] });
        }
      },

      isRecipeLiked: (recipeId: string) => {
        const { likedRecipeIds } = get();
        return likedRecipeIds.includes(recipeId);
      },
      
      // Migration: Backfill local recipes to DB with telemetry & quarantine
      migrateLocalToDb: async () => {
        const { savedRecipes, saveDraftToDb, markDraftSynced, quarantinedRecipes } = get();
        const user = useAuthStore.getState().user;
        
        if (!user) {
          return { migrated: 0, failed: 0 };
        }
        
        // Filter unmigrated recipes (no db_id and either no sync_state or pending)
        const unmigrated = savedRecipes.filter((r: any) => 
          !r.db_id && (!r.sync_state || r.sync_state === 'pending')
        );
        
        if (unmigrated.length === 0) {
          return { migrated: 0, failed: 0 };
        }
        
        const { logTelemetry } = await import('@utils/telemetry');
        const { validateRecipe } = await import('@utils/validation');
        
        logTelemetry('migration_started', { total: unmigrated.length, user_id: user.id });
        
        let migrated = 0;
        let failed = 0;
        let sanitized = 0;
        
        for (const recipe of unmigrated) {
          const tempId = recipe.temp_id || `migration_${user.id}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
          
          try {
            // Debug: log original prompt state
            logTelemetry('migration_recipe_prompt_debug', {
              title: recipe.title,
              has_prompt: !!recipe.prompt,
              prompt_length: recipe.prompt?.length || 0
            });
            
            // Check if sanitization was needed
            const originalIngredients = recipe.ingredients;
            const originalSteps = recipe.steps;
            
            // Validate (includes sanitization)
            const validation = validateRecipe(recipe);
            
            // Debug: log sanitized prompt
            if (validation.valid) {
            }
            
            // Track if sanitization occurred
            const wasSanitized = (
              !Array.isArray(originalIngredients) || 
              !Array.isArray(originalSteps) ||
              !recipe.difficulty ||
              !['easy', 'medium', 'hard'].includes(recipe.difficulty)
            );
            
            if (wasSanitized) {
              sanitized++;
              logTelemetry('migration_item_sanitized', { 
                temp_id: tempId,
                reason: `Coerced null/invalid fields to defaults`
              });
            }
            
            if (!validation.valid) {
              // Quarantine invalid recipe instead of failing silently
              console.error('[Migration] Invalid recipe quarantined:', validation.errors);
              set({ 
                quarantinedRecipes: [
                  ...quarantinedRecipes,
                  {
                    recipe,
                    errors: validation.errors || ['Unknown validation error'],
                    timestamp: Date.now(),
                    temp_id: tempId,
                  }
                ]
              });
              logTelemetry('migration_item_skipped', { 
                temp_id: tempId, 
                errors: validation.errors?.join('; ') || 'unknown' 
              });
              failed++;
              continue;
            }
            
            // Ensure imagePrompt exists (required by GeneratedRecipe type)
            const validatedRecipe = validation.recipe!;
            const recipeWithPrompt = {
              ...validatedRecipe,
              imagePrompt: `Professional food photography of ${validatedRecipe.title}`
            } as GeneratedRecipe;
            
            const dbId = await saveDraftToDb(recipeWithPrompt, tempId);
            
            if (dbId) {
              markDraftSynced(tempId, dbId);
              migrated++;
              logTelemetry('draft_backfilled_to_db', { temp_id: tempId, db_id: dbId });
            } else {
              failed++;
            }
          } catch (error) {
            console.error('[Migration] Failed to migrate recipe:', error);
            logTelemetry('migration_item_error', { 
              temp_id: tempId, 
              error: error instanceof Error ? error.message : String(error) 
            });
            failed++;
          }
          
          // Throttle to avoid rate limits
          await new Promise(resolve => setTimeout(resolve, 200));
        }
        
        // Get current quarantine count (state may have been updated during loop)
        const currentQuarantinedCount = get().quarantinedRecipes.length;
        
        logTelemetry('migration_completed', { 
          migrated, 
          failed, 
          sanitized,
          quarantined: currentQuarantinedCount,
          total: unmigrated.length 
        });
        
        return { migrated, failed };
      },
    }),
    {
      name: 'forked-recipe-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        generatedRecipes: state.generatedRecipes,
        currentRecipe: state.currentRecipe,
        savedRecipes: state.savedRecipes,
        likedRecipeIds: state.likedRecipeIds,
        syncQueue: state.syncQueue, // persist retry queue
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        try {
          const list = Array.isArray((state as any).savedRecipes) ? ((state as any).savedRecipes as any[]) : [];
          
          // Run deduplication to clean up any legacy duplicates
          const { cleaned, duplicatesRemoved } = deduplicateSavedRecipes(list);
          
          // Log telemetry if duplicates were found and removed
          if (duplicatesRemoved > 0) {
            import('@utils/telemetry').then(({ logTelemetry }) => {
              logTelemetry('cookbook_deduplication', { duplicates_removed: duplicatesRemoved, total_saved: cleaned.length });
            }).catch(() => {
              // Silently handle if telemetry import fails
            });
          }

          (state as any).savedRecipes = cleaned as any;
        } catch (error) {
          console.error('[RecipeStore] Error during deduplication:', error);
          // Continue gracefully - don't break hydration
        }
      },
    }
  )
);

/**
 * Migration function to backfill local drafts to DB
 * Wrapper around store method for backwards compatibility
 */
export async function migrateLocalDraftsToDb(): Promise<{
  total: number;
  migrated: number;
  failed: number;
}> {
  const result = await useRecipeStore.getState().migrateLocalToDb();
  return {
    total: result.migrated + result.failed,
    migrated: result.migrated,
    failed: result.failed,
  };
}

// Export recipe constants for use in components
export { RECIPE_STYLES, DIETARY_TAGS };
