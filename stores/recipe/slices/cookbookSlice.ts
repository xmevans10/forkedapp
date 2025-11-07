/**
 * Cookbook Slice for Recipe Store
 * Handles saved recipes and cookbook state
 */

import type { GeneratedRecipe } from '@services/recipeGeneration';
import { deduplicateSavedRecipes } from '@utils/recipe';

interface LocalRecipeMetadata {
  temp_id: string;
  db_id?: string;
  sync_state: 'pending' | 'synced' | 'error';
}

interface CookbookState {
  savedRecipes: (GeneratedRecipe & Partial<LocalRecipeMetadata>)[];
}

interface CookbookActions {
  saveRecipeToCookbook: (recipe: GeneratedRecipe, tempId?: string) => void;
  removeRecipeFromCookbook: (id: string) => void;
  isRecipeInCookbook: (id: string) => boolean;
  deduplicateSavedRecipes: () => void;
}

export type CookbookSlice = CookbookState & CookbookActions;

export function createCookbookSlice(
  set: any,
  get: any
): CookbookSlice {
  return {
    // State
    savedRecipes: [],

    // Actions
    saveRecipeToCookbook: (recipe: GeneratedRecipe, tempId?: string) => {
      const { savedRecipes } = get();
      const dbId = (recipe as any).db_id || (recipe as any).id || undefined;
      const key = dbId || tempId;
      
      if (!key) {
        return;
      }
      
      const exists = savedRecipes.some((r: any) => 
        (dbId && r.db_id === dbId) || (tempId && r.temp_id === tempId)
      );
      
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
      set({ 
        savedRecipes: savedRecipes.filter((r: any) => r.db_id !== id && r.temp_id !== id) 
      });
    },

    isRecipeInCookbook: (id: string) => {
      const { savedRecipes } = get();
      return savedRecipes.some((r: any) => r.db_id === id || r.temp_id === id);
    },

    deduplicateSavedRecipes: () => {
      const { savedRecipes } = get();
      const { cleaned } = deduplicateSavedRecipes(savedRecipes);
      if (cleaned.length < savedRecipes.length) {
        set({ savedRecipes: cleaned });
      }
    },
  };
}




