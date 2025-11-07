/**
 * Social Slice for Recipe Store
 * Handles social interactions (likes) for recipes
 */

interface SocialState {
  likedRecipeIds: string[];
}

interface SocialActions {
  toggleLikeRecipe: (recipeId: string) => void;
  isRecipeLiked: (recipeId: string) => boolean;
}

export type SocialSlice = SocialState & SocialActions;

export function createSocialSlice(
  set: any,
  get: any
): SocialSlice {
  return {
    // State
    likedRecipeIds: [],

    // Actions
    toggleLikeRecipe: (recipeId: string) => {
      const { likedRecipeIds } = get();
      if (likedRecipeIds.includes(recipeId)) {
        // Unlike
        set({ likedRecipeIds: likedRecipeIds.filter((id) => id !== recipeId) });
      } else {
        // Like
        set({ likedRecipeIds: [...likedRecipeIds, recipeId] });
      }
    },

    isRecipeLiked: (recipeId: string) => {
      const { likedRecipeIds } = get();
      return likedRecipeIds.includes(recipeId);
    },
  };
}




