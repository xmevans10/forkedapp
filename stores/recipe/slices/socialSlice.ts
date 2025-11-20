/**
 * Social Slice for Recipe Store
 * Handles social interactions (likes) for recipes
 */

interface SocialState {
  likedRecipeIds: string[];
  likeCounts: Record<string, number>; // Track like counts for recipes
}

interface SocialActions {
  toggleLikeRecipe: (recipeId: string, currentCount?: number) => void;
  isRecipeLiked: (recipeId: string) => boolean;
  setLikeCount: (recipeId: string, count: number) => void;
  getLikeCount: (recipeId: string) => number | undefined;
}

export type SocialSlice = SocialState & SocialActions;

export function createSocialSlice(
  set: any,
  get: any
): SocialSlice {
  return {
    // State
    likedRecipeIds: [],
    likeCounts: {},

    // Actions
    toggleLikeRecipe: (recipeId: string, currentCount?: number) => {
      const { likedRecipeIds, likeCounts } = get();
      const storedCount = likeCounts[recipeId];
      // Use stored count if available, otherwise use provided currentCount, otherwise 0
      const baseCount = storedCount ?? currentCount ?? 0;

      if (likedRecipeIds.includes(recipeId)) {
        // Unlike - decrement count
        set({
          likedRecipeIds: likedRecipeIds.filter((id: string) => id !== recipeId),
          likeCounts: { ...likeCounts, [recipeId]: Math.max(0, baseCount - 1) }
        });
      } else {
        // Like - increment count
        set({
          likedRecipeIds: [...likedRecipeIds, recipeId],
          likeCounts: { ...likeCounts, [recipeId]: baseCount + 1 }
        });
      }
    },

    isRecipeLiked: (recipeId: string) => {
      const { likedRecipeIds } = get();
      return likedRecipeIds.includes(recipeId);
    },

    setLikeCount: (recipeId: string, count: number) => {
      const { likeCounts } = get();
      set({ likeCounts: { ...likeCounts, [recipeId]: count } });
    },

    getLikeCount: (recipeId: string) => {
      const { likeCounts } = get();
      return likeCounts[recipeId];
    },
  };
}
