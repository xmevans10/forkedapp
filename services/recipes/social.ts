/**
 * Recipe Social Interactions
 * Like, save, and social operations for recipes
 */

import { supabase } from '../supabase';
import { isValidUUID } from '@utils/index';
import { createNotification } from '../notifications';

/**
 * Like a recipe
 */
export async function likeRecipe(recipeId: string, userId: string): Promise<boolean> {
  try {
    // Validate UUIDs to prevent database errors with seed recipe IDs
    if (!isValidUUID(recipeId) || !isValidUUID(userId)) {
      return false;
    }

    // Get recipe owner for notification
    const { data: recipe, error: recipeError } = await supabase
      .from('recipes')
      .select('user_id')
      .eq('id', recipeId)
      .single();

    if (recipeError) {
      console.error('Error fetching recipe for notification:', recipeError);
    }

    const { error } = await supabase
      .from('likes')
      .insert([{ recipe_id: recipeId, user_id: userId }]);

    if (error) {
      console.error('Error liking recipe:', error);
      throw new Error(error.message);
    }

    // Create notification for recipe owner
    if (recipe?.user_id && recipe.user_id !== userId) {
      await createNotification({
        user_id: recipe.user_id,
        type: 'like',
        actor_id: userId,
        recipe_id: recipeId,
      });
    }

    return true;
  } catch (error) {
    console.error('likeRecipe failed:', error);
    return false;
  }
}

/**
 * Unlike a recipe
 */
export async function unlikeRecipe(recipeId: string, userId: string): Promise<boolean> {
  try {
    // Validate UUIDs to prevent database errors with seed recipe IDs
    if (!isValidUUID(recipeId) || !isValidUUID(userId)) {
      return false;
    }

    const { error } = await supabase
      .from('likes')
      .delete()
      .eq('recipe_id', recipeId)
      .eq('user_id', userId);

    if (error) {
      console.error('Error unliking recipe:', error);
      throw new Error(error.message);
    }

    return true;
  } catch (error) {
    console.error('unlikeRecipe failed:', error);
    return false;
  }
}

/**
 * Check if a recipe is liked by the user
 */
export async function isRecipeLiked(recipeId: string, userId: string): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from('likes')
      .select('*')
      .eq('recipe_id', recipeId)
      .eq('user_id', userId)
      .single();

    if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
      console.error('Error checking like status:', error);
      return false;
    }

    return !!data;
  } catch (error) {
    console.error('isRecipeLiked failed:', error);
    return false;
  }
}

/**
 * Save a recipe to cookbook
 */
export async function saveRecipe(recipeId: string, userId: string): Promise<boolean> {
  try {
    // Validate UUIDs to prevent database errors with seed recipe IDs
    if (!isValidUUID(recipeId) || !isValidUUID(userId)) {
      return false;
    }

    const { error } = await supabase
      .from('saves')
      .insert([{ recipe_id: recipeId, user_id: userId }]);

    if (error) {
      console.error('Error saving recipe:', error);
      throw new Error(error.message);
    }

    return true;
  } catch (error) {
    console.error('saveRecipe failed:', error);
    return false;
  }
}

/**
 * Unsave a recipe from cookbook
 */
export async function unsaveRecipe(recipeId: string, userId: string): Promise<boolean> {
  try {
    // Validate UUIDs to prevent database errors with seed recipe IDs
    if (!isValidUUID(recipeId) || !isValidUUID(userId)) {
      return false;
    }

    const { error } = await supabase
      .from('saves')
      .delete()
      .eq('recipe_id', recipeId)
      .eq('user_id', userId);

    if (error) {
      console.error('Error unsaving recipe:', error);
      throw new Error(error.message);
    }

    return true;
  } catch (error) {
    console.error('unsaveRecipe failed:', error);
    return false;
  }
}

/**
 * Check if a recipe is saved by the user
 */
export async function isRecipeSaved(recipeId: string, userId: string): Promise<boolean> {
  try {
    if (!isValidUUID(recipeId) || !isValidUUID(userId)) {
      return false;
    }
    const { data, error } = await supabase
      .from('saves')
      .select('*')
      .eq('recipe_id', recipeId)
      .eq('user_id', userId)
      .single();

    if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
      console.error('Error checking save status:', error);
      return false;
    }

    return !!data;
  } catch (error) {
    console.error('isRecipeSaved failed:', error);
    return false;
  }
}

/**
 * Get like count for a recipe
 */
export async function getRecipeLikeCount(recipeId: string): Promise<number> {
  try {
    const { count, error } = await supabase
      .from('likes')
      .select('*', { count: 'exact', head: true })
      .eq('recipe_id', recipeId);

    if (error) {
      console.error('Error getting like count:', error);
      return 0;
    }

    return count || 0;
  } catch (error) {
    console.error('getRecipeLikeCount failed:', error);
    return 0;
  }
}





