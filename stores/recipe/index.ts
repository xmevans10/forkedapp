/**
 * Recipe Store (Zustand)
 * Combines all recipe-related slices: generation, cookbook, sync, social
 * Handles recipe generation, storage, sync, and user interactions
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { GenerationSlice } from './slices/generationSlice';
import { createGenerationSlice } from './slices/generationSlice';

import type { CookbookSlice } from './slices/cookbookSlice';
import { createCookbookSlice } from './slices/cookbookSlice';

import type { SyncSlice } from './slices/syncSlice';
import { createSyncSlice } from './slices/syncSlice';

import type { SocialSlice } from './slices/socialSlice';
import { createSocialSlice } from './slices/socialSlice';

import type { CookingModeSlice } from './slices/cookingModeSlice';
import { createCookingModeSlice } from './slices/cookingModeSlice';

export type RecipeStore = GenerationSlice & CookbookSlice & SyncSlice & SocialSlice & CookingModeSlice;

export const useRecipeStore = create<RecipeStore>()(
  persist(
    (set, get) => ({
      // Combine all slices
      ...createGenerationSlice(set, get),
      ...createCookbookSlice(set, get),
      ...createSyncSlice(set, get),
      ...createSocialSlice(set, get),
      ...createCookingModeSlice(set, get),
    }),
    {
      name: 'recipe-store-v2',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        // Persist only necessary state
        generatedRecipes: state.generatedRecipes,
        savedRecipes: state.savedRecipes,
        likedRecipeIds: state.likedRecipeIds,
        likeCounts: state.likeCounts,
        syncQueue: state.syncQueue,
        quarantinedRecipes: state.quarantinedRecipes,
        // Cooking mode - persist essential state fields directly at top level for proper hydration
        sessionId: state.sessionId,
        recipeId: state.recipeId,
        recipeDbId: state.recipeDbId,
        recipeName: state.recipeName,
        servings: state.servings,
        startedAt: state.startedAt,
        lastPersistedAt: state.lastPersistedAt,
        stepIndex: state.stepIndex,
        steps: state.steps,
        ingredientChecklist: state.ingredientChecklist,
        utensilChecklist: state.utensilChecklist,
        timers: state.timers,
        sessionStatus: state.sessionStatus,
        completionHistory: state.completionHistory,
      }),
    }
  )
);

// Export types for external use
export type { GeneratedRecipe, RecipeGenerationOptions } from '@services/recipeGeneration';

// Boot-time utilities
export function resumeCookingSessionIfNeeded(): void {
  const store = useRecipeStore.getState();
  if (store.selectHasActiveCookingSession()) {
    store.resumeSessionFromStorage();
  }
}


