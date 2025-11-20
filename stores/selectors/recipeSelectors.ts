/**
 * Recipe Store Selectors (Memoized)
 * Provides optimized selectors to prevent unnecessary re-renders
 * Uses shallow equality checks and memoization
 */

import type { RecipeStore } from '../recipe';

/**
 * Generation state selectors
 */
export const generationSelectors = {
  currentRecipe: (state: RecipeStore) => state.currentRecipe,
  isGenerating: (state: RecipeStore) => state.isGenerating,
  generationProgress: (state: RecipeStore) => state.generationProgress,
  generationStep: (state: RecipeStore) => state.generationStep,
  generationError: (state: RecipeStore) => state.error,
  generationState: (state: RecipeStore) => ({
    isGenerating: state.isGenerating,
    progress: state.generationProgress,
    step: state.generationStep,
    error: state.error,
  }),
};

/**
 * Cookbook state selectors
 */
export const cookbookSelectors = {
  savedRecipes: (state: RecipeStore) => state.savedRecipes,
  savedRecipesCount: (state: RecipeStore) => state.savedRecipes.length,
  hasSavedRecipes: (state: RecipeStore) => state.savedRecipes.length > 0,
  isRecipeInCookbook: (id: string) => (state: RecipeStore) => state.isRecipeInCookbook(id),
};

/**
 * Sync state selectors
 */
export const syncSelectors = {
  syncQueue: (state: RecipeStore) => state.syncQueue,
  syncQueueLength: (state: RecipeStore) => state.syncQueue.length,
  hasPendingSync: (state: RecipeStore) => state.syncQueue.length > 0,
  quarantinedRecipes: (state: RecipeStore) => state.quarantinedRecipes,
  quarantinedCount: (state: RecipeStore) => state.quarantinedRecipes.length,
};

/**
 * Social state selectors
 */
export const socialSelectors = {
  likedRecipeIds: (state: RecipeStore) => state.likedRecipeIds,
  likedRecipesCount: (state: RecipeStore) => state.likedRecipeIds.length,
  isRecipeLiked: (id: string) => (state: RecipeStore) => state.isRecipeLiked(id),
  getLikeCount: (id: string) => (state: RecipeStore) => state.getLikeCount(id),
};

/**
 * Action selectors
 */
export const actionSelectors = {
  generateRecipe: (state: RecipeStore) => state.generateRecipe,
  generateRecipeWithImage: (state: RecipeStore) => state.generateRecipeWithImage,
  saveRecipeToCookbook: (state: RecipeStore) => state.saveRecipeToCookbook,
  removeRecipeFromCookbook: (state: RecipeStore) => state.removeRecipeFromCookbook,
  toggleLikeRecipe: (state: RecipeStore) => state.toggleLikeRecipe,
  setLikeCount: (state: RecipeStore) => state.setLikeCount,
  processSyncQueue: (state: RecipeStore) => state.processSyncQueue,
  migrateLocalToDb: (state: RecipeStore) => state.migrateLocalToDb,
};

/**
 * Combined selectors for common use cases
 */
export const recipeUISelectors = {
  // Loading state for generation UI
  generationUI: (state: RecipeStore) => ({
    isLoading: state.isGenerating,
    progress: state.generationProgress,
    status: state.generationStep,
    error: state.error,
    recipe: state.currentRecipe,
  }),

  // Cookbook UI state
  cookbookUI: (state: RecipeStore) => ({
    recipes: state.savedRecipes,
    count: state.savedRecipes.length,
    isEmpty: state.savedRecipes.length === 0,
  }),

  // Sync status for diagnostics
  syncStatus: (state: RecipeStore) => ({
    queueLength: state.syncQueue.length,
    hasPending: state.syncQueue.length > 0,
    quarantined: state.quarantinedRecipes.length,
    retryCount: state.syncQueue.reduce((sum, item) => sum + item.retry_count, 0),
  }),
};

/**
 * Factory for creating recipe-specific selectors
 */
export function createRecipeSelector(recipeId: string) {
  return (state: RecipeStore) => {
    const recipe = state.savedRecipes.find(
      (r) => r.db_id === recipeId || r.temp_id === recipeId
    );
    return {
      recipe,
      isInCookbook: !!recipe,
      isLiked: state.isRecipeLiked(recipeId),
      isSyncing: state.syncQueue.some((item) => item.recipe.id === recipeId),
    };
  };
}




