import { useState, useCallback, useEffect } from 'react';
import { getRecipeById } from '@services/recipes';
import { useRecipeStore } from '@stores';

export function useRecipeDetail(recipeId?: string) {
  const [recipe, setRecipe] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [likeCount, setLikeCount] = useState(0);

  const { currentRecipe, generatedRecipes } = useRecipeStore();

  const loadRecipe = useCallback(async () => {
    if (!recipeId) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);

    try {
      // Check if it's current recipe
      if (recipeId === 'current' && currentRecipe) {
        setRecipe(currentRecipe);
        setIsLoading(false);
        return;
      }

      // Check history
      const historyRecipe = generatedRecipes.find((_, i) => i.toString() === recipeId);
      if (historyRecipe) {
        setRecipe(historyRecipe);
        setIsLoading(false);
        return;
      }

      const localRecipeById = generatedRecipes.find((item: any) => item?.localId === recipeId);
      if (localRecipeById) {
        setRecipe(localRecipeById);
        setIsLoading(false);
        return;
      }

      // Load from database
      const dbRecipe = await getRecipeById(recipeId);
      if (dbRecipe) {
        const dbRecipeAny = dbRecipe as any;
        const mappedRecipe = {
          id: dbRecipe.id,
          user_id: dbRecipe.user_id,
          title: dbRecipe.title,
          description: dbRecipe.description,
          caption: dbRecipe.caption,
          imageUrl: dbRecipe.image_url,
          authorName: dbRecipeAny.author_display_name || dbRecipeAny.author_username,
          author: dbRecipeAny.author_username,
          authorAvatarUrl: dbRecipeAny.author_avatar_url,
          prepTime: dbRecipe.prep_time || 0,
          cookTime: dbRecipe.cook_time || 0,
          servings: dbRecipe.servings || 4,
          style: dbRecipe.style || '',
          dietaryTags: dbRecipe.dietary_tags || [],
          difficulty: dbRecipe.difficulty || 'medium',
          ingredients: dbRecipe.ingredients || [],
          steps: dbRecipe.steps || [],
          prompt: dbRecipe.prompt,
          mealType: dbRecipe.meal_type || '',
          spiceLevel: dbRecipe.spice_level || '',
          courseType: dbRecipe.course_type || '',
          customTags: dbRecipe.custom_tags || [],
          is_public: dbRecipe.is_public,
        };

        setRecipe(mappedRecipe);
        setLikeCount(dbRecipeAny.likes_count || 0);
      }
    } catch (error) {
      console.error('Error loading recipe:', error);
    } finally {
      setIsLoading(false);
    }
  }, [recipeId, currentRecipe, generatedRecipes]);

  useEffect(() => {
    loadRecipe();
  }, [recipeId, loadRecipe]);

  return {
    recipe,
    isLoading,
    likeCount,
    loadRecipe,
  };
}


