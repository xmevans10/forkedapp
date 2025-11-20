/**
 * Recipe CRUD Operations
 * Core Create, Read, Update, Delete operations for recipes
 */

import { supabase } from '../supabase';
import type { Recipe, RecipeInsert, RecipeUpdate } from '@types/database';
import { isValidUUID } from '@utils/index';

const throwIfMetadataColumnsMissing = (error: any) => {
  const message = typeof error?.message === 'string' ? error.message : '';
  if (error?.code === '42703') {
    const hasColumnError =
      message.includes('meal_type') ||
      message.includes('spice_level') ||
      message.includes('course_type') ||
      message.includes('custom_tags') ||
      message.includes('caption');

    const isEmptyMessage = message.trim() === '';

    if (hasColumnError || isEmptyMessage) {
      console.error('[Supabase] Recipe metadata columns missing. Run migrations 014 (metadata fields) and 015 (caption) on the active project.');
      throw new Error('Supabase schema is missing recipe metadata columns. Run migrations 014_add_recipe_metadata_fields.sql and 015_add_recipe_caption.sql on your Supabase project, then restart the app.');
    }
  }
};

/**
 * Get a recipe by ID
 * Purpose: Selective column fetching to reduce payload size and improve performance
 */
export async function getRecipeById(recipeId: string): Promise<Recipe | null> {
  try {
    // Validate UUID to prevent database errors with seed recipe IDs
    if (!isValidUUID(recipeId)) {
      return null;
    }

    // Fetch only needed columns to reduce payload size
    const { data, error } = await supabase
      .from('recipes')
      .select('id, user_id, title, prompt, description, caption, image_url, ingredients, steps, style, dietary_tags, difficulty, prep_time, cook_time, servings, meal_type, spice_level, course_type, custom_tags, is_public, created_at, updated_at')
      .eq('id', recipeId)
      .single();

    if (error) {
      // PGRST116 means no rows found - this is not an error, just return null
      if (error.code === 'PGRST116') {
        console.log(`Recipe ${recipeId} not found in database`);
        return null;
      }

      console.error('Error fetching recipe:', error);
      throwIfMetadataColumnsMissing(error);
      throw new Error(error.message);
    }

    return data;
  } catch (error) {
    console.error('getRecipeById failed:', error);
    return null;
  }
}

/**
 * Create a new recipe in the database
 */
export async function createRecipe(recipe: RecipeInsert): Promise<Recipe | null> {
  try {
    const { data, error } = await supabase
      .from('recipes')
      .insert([recipe])
      .select()
      .single();

    if (error) {
      console.error('Error creating recipe:', error);
      throwIfMetadataColumnsMissing(error);
      throw new Error(error.message);
    }

    return data;
  } catch (error) {
    console.error('createRecipe failed:', error);
    return null;
  }
}

/**
 * Update an existing recipe
 */
export async function updateRecipe(
  recipeId: string,
  updates: RecipeUpdate
): Promise<Recipe | null> {
  try {
    // First, check if recipe is published
    const { data: existingRecipe, error: fetchError } = await supabase
      .from('recipes')
      .select('is_public')
      .eq('id', recipeId)
      .single();

    if (fetchError) {
      console.error('Error fetching recipe for update check:', fetchError);
      throw new Error(fetchError.message);
    }

    // Prevent updates to published recipes
    if (existingRecipe?.is_public) {
      throw new Error('Cannot edit published recipes');
    }

    const { data, error } = await supabase
      .from('recipes')
      .update(updates)
      .eq('id', recipeId)
      .select()
      .single();

    if (error) {
      console.error('Error updating recipe:', error);
      throwIfMetadataColumnsMissing(error);
      throw new Error(error.message);
    }

    return data;
  } catch (error) {
    console.error('updateRecipe failed:', error);
    return null;
  }
}

/**
 * Delete a recipe
 */
export async function deleteRecipe(recipeId: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('recipes')
      .delete()
      .eq('id', recipeId);

    if (error) {
      console.error('Error deleting recipe:', error);
      throw new Error(error.message);
    }

    return true;
  } catch (error) {
    console.error('deleteRecipe failed:', error);
    return false;
  }
}

/**
 * Bulk delete multiple recipes
 * Efficient batch deletion for drafts management
 */
export async function bulkDeleteRecipes(recipeIds: string[]): Promise<{ success: boolean; deletedCount: number; errors: string[] }> {
  try {
    if (recipeIds.length === 0) {
      return { success: true, deletedCount: 0, errors: [] };
    }

    // Validate all IDs are UUIDs
    const validIds = recipeIds.filter(id => isValidUUID(id));
    if (validIds.length !== recipeIds.length) {
      console.warn('[bulkDeleteRecipes] Some IDs are not valid UUIDs, filtering them out');
    }

    const { error, count } = await supabase
      .from('recipes')
      .delete({ count: 'exact' })
      .in('id', validIds);

    if (error) {
      console.error('Error bulk deleting recipes:', error);
      return { success: false, deletedCount: 0, errors: [error.message] };
    }

    return {
      success: true,
      deletedCount: count || validIds.length,
      errors: []
    };
  } catch (error) {
    console.error('bulkDeleteRecipes failed:', error);
    return {
      success: false,
      deletedCount: 0,
      errors: [error instanceof Error ? error.message : 'Unknown error']
    };
  }
}

/**
 * Bulk publish multiple recipes
 * Efficient batch publishing for drafts management
 */
export async function bulkPublishRecipes(recipeIds: string[]): Promise<{ success: boolean; publishedCount: number; errors: string[] }> {
  try {
    if (recipeIds.length === 0) {
      return { success: true, publishedCount: 0, errors: [] };
    }

    // Validate all IDs are UUIDs
    const validIds = recipeIds.filter(id => isValidUUID(id));
    if (validIds.length !== recipeIds.length) {
      console.warn('[bulkPublishRecipes] Some IDs are not valid UUIDs, filtering them out');
    }

    const { error, count } = await supabase
      .from('recipes')
      .update({ is_public: true })
      .in('id', validIds)
      .eq('is_public', false); // Only update drafts

    if (error) {
      console.error('Error bulk publishing recipes:', error);
      return { success: false, publishedCount: 0, errors: [error.message] };
    }

    return {
      success: true,
      publishedCount: count || 0,
      errors: []
    };
  } catch (error) {
    console.error('bulkPublishRecipes failed:', error);
    return {
      success: false,
      publishedCount: 0,
      errors: [error instanceof Error ? error.message : 'Unknown error']
    };
  }
}





