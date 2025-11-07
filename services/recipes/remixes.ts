/**
 * Recipe Remixes
 * Remix tracking and remix-related operations
 */

import { supabase } from '../supabase';
import type { Recipe } from '@types/database';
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
    
    if (hasColumnError) {
      throw new Error('Supabase schema is missing recipe metadata columns.');
    }
  }
};

/**
 * Create a remix linkage between original and remixed recipe
 */
export async function createRemix(
  originalRecipeId: string,
  remixedRecipeId: string
): Promise<boolean> {
  try {
    // Validate UUIDs
    if (!isValidUUID(originalRecipeId) || !isValidUUID(remixedRecipeId)) {
      return false;
    }

    // Check if remix already exists
    const { data: existing, error: _checkError } = await supabase
      .from('remixes')
      .select('id')
      .eq('original_recipe_id', originalRecipeId)
      .eq('remixed_recipe_id', remixedRecipeId)
      .single();

    if (existing) {
      return true;
    }

    // Insert remix linkage
    const { error } = await supabase
      .from('remixes')
      .insert([{
        original_recipe_id: originalRecipeId,
        remixed_recipe_id: remixedRecipeId,
      }]);

    if (error) {
      // Ignore unique constraint violations (duplicate remixes)
      if (error.code === '23505') {
        return true;
      }
      console.error('Error creating remix:', error);
      
      // Log telemetry for failure
      const { logTelemetry } = await import('@utils/telemetry');
      logTelemetry('remix_failed', { 
        original_id: originalRecipeId, 
        remixed_id: remixedRecipeId, 
        error: error.message 
      });
      
      throw new Error(error.message);
    }

    // Log telemetry for success
    const { logTelemetry } = await import('@utils/telemetry');
    logTelemetry('remix_created', { 
      original_id: originalRecipeId, 
      remixed_id: remixedRecipeId 
    });

    return true;
  } catch (error) {
    console.error('createRemix failed:', error);
    return false;
  }
}

/**
 * Get the count of remixes for a recipe
 */
export async function getRemixCount(recipeId: string): Promise<number> {
  try {
    // Validate UUID
    if (!isValidUUID(recipeId)) {
      return 0;
    }

    const { count, error } = await supabase
      .from('remixes')
      .select('*', { count: 'exact', head: true })
      .eq('original_recipe_id', recipeId);

    if (error) {
      console.error('Error getting remix count:', error);
      return 0;
    }

    return count || 0;
  } catch (error) {
    console.error('getRemixCount failed:', error);
    return 0;
  }
}

/**
 * Get the original recipe if this recipe is a remix
 */
export async function getRemixSource(recipeId: string): Promise<Recipe | null> {
  try {
    // Validate UUID
    if (!isValidUUID(recipeId)) {
      return null;
    }

    // Find the remix record where this recipe is the remixed_recipe_id
    const { data: remixData, error: remixError } = await supabase
      .from('remixes')
      .select('original_recipe_id')
      .eq('remixed_recipe_id', recipeId)
      .single();

    if (remixError || !remixData) {
      // Not a remix or error
      return null;
    }

    // Fetch the original recipe
    const { data, error } = await supabase
      .from('recipes')
      .select('id, user_id, title, prompt, description, caption, image_url, ingredients, steps, style, dietary_tags, difficulty, prep_time, cook_time, servings, meal_type, spice_level, course_type, custom_tags, is_public, created_at, updated_at')
      .eq('id', remixData.original_recipe_id)
      .single();

    if (error) {
      console.error('Error fetching remix source:', error);
      return null;
    }

    return data;
  } catch (error) {
    console.error('getRemixSource failed:', error);
    return null;
  }
}

/**
 * Get all remixes of a recipe
 */
export async function getRemixes(
  originalRecipeId: string,
  limit: number = 10
): Promise<any[]> {
  try {
    // Validate UUID
    if (!isValidUUID(originalRecipeId)) {
      return [];
    }

    // Get remix records
    const { data: remixData, error: remixError } = await supabase
      .from('remixes')
      .select('remixed_recipe_id')
      .eq('original_recipe_id', originalRecipeId)
      .limit(limit);

    if (remixError || !remixData || remixData.length === 0) {
      return [];
    }

    // Get the remixed recipes
    const remixedIds = remixData.map(r => r.remixed_recipe_id);
    const { data: recipes, error: recipesError } = await supabase
      .from('recipes')
      .select('id, title, description, caption, image_url, style, difficulty, dietary_tags, prep_time, cook_time, servings, meal_type, spice_level, course_type, custom_tags, is_public, created_at')
      .in('id', remixedIds)
      .eq('is_public', true) // Only show public remixes
      .order('created_at', { ascending: false });

    if (recipesError) {
      throwIfMetadataColumnsMissing(recipesError);
      console.error('Error fetching remixes:', recipesError);
      return [];
    }

    return recipes || [];
  } catch (error) {
    console.error('getRemixes failed:', error);
    return [];
  }
}





