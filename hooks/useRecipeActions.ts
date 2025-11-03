import { useCallback } from 'react';
import { Alert, Share } from 'react-native';
import { useAuthStore } from '@stores/authStore';
import { useRecipeStore } from '@stores';
import { 
  likeRecipe, 
  unlikeRecipe, 
  saveRecipe, 
  unsaveRecipe 
} from '@services/recipes';
import { logTelemetry } from '@utils/telemetry';

interface UseRecipeActionsReturn {
  handleLikeRecipe: (recipeId: string) => Promise<void>;
  handleSaveRecipe: (recipeId: string) => Promise<void>;
  handleShareRecipe: (recipe: any) => Promise<void>;
}

export function useRecipeActions(): UseRecipeActionsReturn {
  const { user } = useAuthStore();
  const { 
    toggleLikeRecipe, 
    isRecipeLiked,
    saveRecipeToCookbook,
    removeRecipeFromCookbook,
    isRecipeInCookbook,
  } = useRecipeStore();

  const handleLikeRecipe = useCallback(
    async (recipeId: string) => {
      if (!user?.id) {
        Alert.alert('hey there!', 'please log in to like recipes');
        return;
      }

      const isLiked = isRecipeLiked(recipeId);

      // Optimistic update - update local state first
      toggleLikeRecipe(recipeId);

      // Sync with database
      try {
        if (isLiked) {
          await unlikeRecipe(recipeId, user.id);
        } else {
          await likeRecipe(recipeId, user.id);
        }
      } catch (error) {
        // Revert on error
        toggleLikeRecipe(recipeId);
        console.error('Error liking recipe:', error);
        Alert.alert('oops!', 'couldn\'t update that like. try again?');
      }
    },
    [user?.id, isRecipeLiked, toggleLikeRecipe]
  );

  const handleSaveRecipe = useCallback(
    async (recipe: any) => {
      if (!user?.id) {
        Alert.alert('hey there!', 'please log in to save recipes');
        return;
      }

      const isSaved = isRecipeInCookbook(recipe.id);

      // Optimistic update - update local state first
      if (isSaved) {
        removeRecipeFromCookbook(recipe.id);
      } else {
        saveRecipeToCookbook(recipe);
      }

      // Sync with database
      try {
        if (isSaved) {
          await unsaveRecipe(recipe.id, user.id);
          Alert.alert('removed', 'recipe removed from your cookbook ✨');
        } else {
          await saveRecipe(recipe.id, user.id);
          Alert.alert('saved!', 'recipe saved to your cookbook 🎉');
        }
      } catch (error) {
        // Revert on error
        if (isSaved) {
          saveRecipeToCookbook(recipe);
        } else {
          removeRecipeFromCookbook(recipe.id);
        }
        console.error('Error saving recipe:', error);
        Alert.alert('oops!', 'couldn\'t save that recipe. try again?');
      }
    },
    [user?.id, isRecipeInCookbook, saveRecipeToCookbook, removeRecipeFromCookbook]
  );

  const handleShareRecipe = useCallback(async (recipe: any) => {
    try {
      await Share.share({
        message: `Check out this recipe: ${recipe.title}\n\nBy ${recipe.authorName} (@${recipe.author})`,
        title: recipe.title,
      });

      // Log telemetry
      logTelemetry('recipe_shared', {
        recipe_id: recipe.id,
        recipe_title: recipe.title,
      });
    } catch (error) {
      console.error('Share failed:', error);
    }
  }, []);

  return {
    handleLikeRecipe,
    handleSaveRecipe,
    handleShareRecipe,
  };
}




