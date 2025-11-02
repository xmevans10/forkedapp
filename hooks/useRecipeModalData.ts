import { useEffect, useState, useMemo } from 'react';
import { Alert } from 'react-native';
import { GeneratedRecipe } from '@services/recipeGeneration';
import { getRecipeComments, createComment, deleteComment } from '@services/comments';
import { getRemixSource } from '@services/recipes';
import type { CommentWithAuthor } from '@types';
import { validateRecipe, sanitizeRecipe, safeArray, logTelemetry, formatIngredientDisplay, scaleIngredientQuantity, ensureString, parseJsonArraySafe } from '@utils';

interface UseRecipeModalDataProps {
  recipe: (GeneratedRecipe & { id?: string; remixes_count?: number }) | null;
  isOpen: boolean;
  userId?: string;
  servingsMultiplier?: number;
}

interface UseRecipeModalDataReturn {
  safeRecipe: any;
  ingredientTexts: string[];
  stepTexts: string[];
  comments: CommentWithAuthor[];
  isLoadingComments: boolean;
  commentCount: number;
  remixSource: any;
  validationErrors: string[];
  loadComments: () => Promise<void>;
  handleCreateComment: (text: string) => Promise<void>;
  handleDeleteComment: (commentId: string) => Promise<void>;
}

export function useRecipeModalData({
  recipe,
  isOpen,
  userId,
  servingsMultiplier = 1,
}: UseRecipeModalDataProps): UseRecipeModalDataReturn {
  const [comments, setComments] = useState<CommentWithAuthor[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [commentCount, setCommentCount] = useState(0);
  const [remixSource, setRemixSource] = useState<any>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  // Validate recipe on open
  useEffect(() => {
    if (isOpen && recipe) {
      const validation = validateRecipe(recipe);
      if (!validation.valid) {
        console.warn('[RecipeModal] Malformed recipe:', {
          reasonCode: validation.reasonCode,
          errors: validation.errors,
        });
        
        logTelemetry('malformed_recipe_displayed', { 
          recipe_id: recipe.id, 
          reasonCode: validation.reasonCode,
          errors: validation.errors,
          timestamp: Date.now(),
        });
        
        setValidationErrors(validation.errors || []);
        
        const message = validation.reasonCode === 'empty_title' 
          ? 'Recipe title is missing or empty.' 
          : validation.reasonCode === 'invalid_ingredients'
          ? 'Some ingredients may be incomplete.'
          : validation.reasonCode === 'invalid_steps'
          ? 'Some steps may be incomplete.'
          : 'Some recipe details may be incomplete.';
        
        Alert.alert('Recipe Data Issue', message);
      } else {
        setValidationErrors([]);
      }
    }
  }, [isOpen, recipe]);

  // Load comments and remix info
  useEffect(() => {
    if (isOpen && recipe?.id) {
      loadComments();
      loadRemixInfo();
    } else {
      setComments([]);
      setCommentCount(0);
      setRemixSource(null);
    }
  }, [isOpen, recipe?.id]);

  const loadRemixInfo = async () => {
    if (!recipe?.id) return;

    try {
      const source = await getRemixSource(recipe.id);
      setRemixSource(source);
    } catch (error) {
      console.error('Failed to load remix info:', error);
    }
  };

  const loadComments = async () => {
    if (!recipe?.id) return;

    setIsLoadingComments(true);
    try {
      const { data, error } = await getRecipeComments(recipe.id, 50, 0);
      if (error) {
        console.error('Error loading comments:', error);
      } else {
        setComments(data || []);
        setCommentCount(data?.length || 0);
      }
    } catch (error) {
      console.error('Failed to load comments:', error);
    } finally {
      setIsLoadingComments(false);
    }
  };

  const handleCreateComment = async (text: string) => {
    if (!recipe?.id) {
      Alert.alert('Save Recipe First', 'Please save this recipe before commenting.');
      return;
    }
    
    if (!userId) {
      Alert.alert('Login Required', 'Please log in to comment.');
      return;
    }

    try {
      const { error } = await createComment(recipe.id, userId, text);
      if (error) {
        Alert.alert('Error', 'Failed to post comment. Please try again.');
      } else {
        await loadComments();
      }
    } catch (error) {
      console.error('Failed to create comment:', error);
      Alert.alert('Error', 'Failed to post comment. Please try again.');
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!userId) return;

    try {
      const { success, error } = await deleteComment(commentId, userId);
      if (error || !success) {
        throw new Error('Failed to delete');
      }
      await loadComments();
    } catch (error) {
      console.error('Failed to delete comment:', String(error));
      throw error;
    }
  };

  // Process recipe data
  const safeRecipe = useMemo(() => {
    if (!recipe) return null;

    const recipeData = recipe as any;

    // Parse arrays with better error handling
    const parsedIngredients = parseJsonArraySafe(recipeData.ingredients, 'ingredients');
    const parsedSteps = parseJsonArraySafe(recipeData.steps, 'steps');

    const normalizedIngredients = parsedIngredients ?? [];
    const normalizedSteps = parsedSteps ?? [];

    // Build source object with normalized arrays
    const camelCaseSource = {
      ...recipeData,
      title: ensureString(recipeData.title, 'Untitled Recipe', 'title'),
      description: ensureString(recipeData.description, '', 'description'),
      prompt: ensureString(
        recipeData.prompt ?? recipeData.original_prompt ?? recipeData.prompt_text ?? recipeData.title,
        '',
        'prompt'
      ),
      caption: recipeData.caption ? ensureString(recipeData.caption, '', 'caption') : undefined,
      ingredients: normalizedIngredients,
      steps: normalizedSteps,
      dietaryTags: Array.isArray(recipeData.dietaryTags) 
        ? recipeData.dietaryTags 
        : Array.isArray(recipeData.dietary_tags) 
        ? recipeData.dietary_tags 
        : [],
      customTags: Array.isArray(recipeData.customTags)
        ? recipeData.customTags
        : Array.isArray(recipeData.custom_tags)
        ? recipeData.custom_tags
        : [],
      mealType: recipeData.mealType ?? recipeData.meal_type,
      spiceLevel: recipeData.spiceLevel ?? recipeData.spice_level,
      courseType: recipeData.courseType ?? recipeData.course_type,
    };

    // Sanitize the recipe
    const sanitized = sanitizeRecipe(camelCaseSource);

    const coerceNumber = (value: unknown, fallback: number): number => {
      if (typeof value === 'number' && Number.isFinite(value)) {
        return value;
      }
      if (typeof value === 'string') {
        const parsed = Number(value);
        if (Number.isFinite(parsed)) {
          return parsed;
        }
      }
      return fallback;
    };

    return {
      ...recipeData,
      ...sanitized,
      title: ensureString(sanitized.title, 'Untitled Recipe', 'sanitized.title'),
      description: ensureString(sanitized.description, '', 'sanitized.description'),
      prompt: ensureString(sanitized.prompt, '', 'sanitized.prompt'),
      caption: sanitized.caption ? ensureString(sanitized.caption, '', 'sanitized.caption') : undefined,
      dietaryTags: safeArray(sanitized.dietaryTags).map(tag => ensureString(tag, '', 'dietaryTag')),
      customTags: safeArray(sanitized.customTags).map(tag => ensureString(tag, '', 'customTag')),
      mealType: sanitized.mealType,
      spiceLevel: sanitized.spiceLevel,
      courseType: sanitized.courseType,
      ingredients: safeArray(sanitized.ingredients),
      steps: safeArray(sanitized.steps),
      prepTime: coerceNumber(recipeData.prepTime ?? recipeData.prep_time ?? sanitized.prepTime, 0),
      cookTime: coerceNumber(recipeData.cookTime ?? recipeData.cook_time ?? sanitized.cookTime, 0),
      servings: coerceNumber(recipeData.servings ?? sanitized.servings, 4),
      remixes_count: coerceNumber(recipeData.remixes_count, 0),
    };
  }, [recipe]);

  // Process ingredient texts with servings scaling
  const ingredientTexts = useMemo<string[]>(() => {
    if (!safeRecipe) return [];

    const items = safeArray(safeRecipe.ingredients)
      .map((ingredient, idx) => {
        try {
          // Scale ingredient by servings multiplier
          const scaledIngredient = scaleIngredientQuantity(ingredient, servingsMultiplier);
          
          // Ensure ingredient is an object
          if (typeof scaledIngredient === 'string') {
            return scaledIngredient.trim();
          }
          
          if (!scaledIngredient || typeof scaledIngredient !== 'object') {
            return '';
          }

          const formatted = formatIngredientDisplay(scaledIngredient as any);
          const result = ensureString(formatted, '', `ingredient[${idx}]`).trim();
          
          return result;
        } catch (error) {
          console.error('[RecipeModal] Failed to format ingredient:', ingredient, error);
          return '';
        }
      })
      .filter((text) => text.length > 0);

    return items;
  }, [safeRecipe, servingsMultiplier]);

  // Process step texts
  const stepTexts = useMemo<string[]>(() => {
    if (!safeRecipe) return [];

    const stepsList = safeArray(safeRecipe.steps)
      .map((step, idx) => {
        // Handle string format (legacy bot recipes)
        if (typeof step === 'string') {
          return step.trim();
        }

        // Handle object format (current user recipes and new bot recipes)
        if (step && typeof step === 'object') {
          const candidate = (step as any).instruction ?? (step as any).text ?? '';
          const result = ensureString(candidate, '', `step[${idx}]`).trim();
          return result;
        }

        // Handle null/undefined
        if (step === null || step === undefined) {
          return '';
        }

        // Fallback: convert to string
        return ensureString(step, '', `step[${idx}]`).trim();
      })
      .filter((text) => text.length > 0);

    return stepsList;
  }, [safeRecipe]);

  return {
    safeRecipe,
    ingredientTexts,
    stepTexts,
    comments,
    isLoadingComments,
    commentCount,
    remixSource,
    validationErrors,
    loadComments,
    handleCreateComment,
    handleDeleteComment,
  };
}

