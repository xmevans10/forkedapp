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

export type RecipeStore = GenerationSlice & CookbookSlice & SyncSlice & SocialSlice;

export const useRecipeStore = create<RecipeStore>()(
  persist(
    (set, get) => ({
      // Combine all slices
      ...createGenerationSlice(set, get),
      ...createCookbookSlice(set, get),
      ...createSyncSlice(set, get),
      ...createSocialSlice(set, get),
    }),
    {
      name: 'recipe-store-v2',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        // Persist only necessary state
        generatedRecipes: state.generatedRecipes,
        savedRecipes: state.savedRecipes,
        likedRecipeIds: state.likedRecipeIds,
        syncQueue: state.syncQueue,
        quarantinedRecipes: state.quarantinedRecipes,
      }),
    }
  )
);

// Export types for external use
export type { GeneratedRecipe, RecipeGenerationOptions } from '@services/recipeGeneration';
export type { RecipeStore };




