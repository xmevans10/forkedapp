/**
 * Recipe Drafts Management
 * Draft recipes, publishing, and draft-related operations
 */

import { supabase } from '../supabase';
import type { Recipe, RecipeInsert } from '@types/database';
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
 * Get user's draft recipes (unpublished)
 * Purpose: Paginated, selective column fetching with proper indexing
 */
export async function getDraftRecipes(
  userId: string,
  limit: number = 20,
  offset: number = 0
): Promise<any[]> {
  try {
    // Selective columns to reduce payload
    const { data, error } = await supabase
      .from('recipes')
      .select('id, title, description, caption, image_url, style, difficulty, dietary_tags, prep_time, cook_time, servings, meal_type, spice_level, course_type, custom_tags, is_public, created_at, ingredients, steps')
      .eq('user_id', userId)
      .eq('is_public', false)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('Error fetching draft recipes:', error);
      throwIfMetadataColumnsMissing(error);
      throw new Error(error.message);
    }

    return data || [];
  } catch (error) {
    console.error('getDraftRecipes failed:', error);
    return [];
  }
}

/**
 * Insert a draft recipe (unpublished) for a user
 * 
 * @param userId - User ID
 * @param recipe - Recipe data to insert
 * @param clientTempId - Optional local temp ID for tracking (stored but not used for deduplication)
 * 
 * Note: Migration is one-shot (guarded by AsyncStorage), so we use simple insert.
 * The unique constraint on (user_id, client_temp_id) will prevent duplicates if retry occurs.
 */
export async function insertDraftRecipe(
  userId: string,
  recipe: RecipeInsert,
  clientTempId?: string
): Promise<Recipe | null> {
  try {
    // Validate user ID
    if (!isValidUUID(userId)) {
      console.error('Invalid user ID for draft insert:', userId);
      return null;
    }

    // Sanitize inputs
    const sanitized: any = {
      ...recipe,
      user_id: userId,
      title: recipe.title.slice(0, 200), // max length
      description: recipe.description?.slice(0, 200) || null,
      prompt: recipe.prompt.slice(0, 500), // max length
      is_public: false, // enforce draft
      client_temp_id: clientTempId || null,
    };

    // Use simple insert - unique constraint will prevent duplicates
    // Migration one-shot guard makes complex upsert unnecessary
    const { data, error } = await supabase
      .from('recipes')
      .insert([sanitized])
      .select()
      .single();

    if (error) {
      // If duplicate (unique violation), fetch and return existing recipe
      if (error.code === '23505' && clientTempId) {
        try {
          const { data: existing, error: fetchError } = await supabase
            .from('recipes')
            .select()
            .eq('user_id', userId)
            .eq('client_temp_id', clientTempId)
            .single();
          
          if (fetchError) {
            console.error('[Insert] Failed to fetch existing recipe:', fetchError);
            return null;
          }
          
          return existing || null;
        } catch (fetchErr) {
          console.error('[Insert] Error fetching duplicate recipe:', fetchErr);
          return null;
        }
      }
      console.error('Error inserting draft recipe:', error);
      throw new Error(error.message);
    }

    return data;
  } catch (error) {
    console.error('insertDraftRecipe failed:', error);
    return null;
  }
}

/**
 * Publish a draft recipe (make it public)
 */
export async function publishRecipe(recipeId: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('recipes')
      .update({ is_public: true, updated_at: new Date().toISOString() })
      .eq('id', recipeId);

    if (error) {
      console.error('Error publishing recipe:', error);
      throw new Error(error.message);
    }

    return true;
  } catch (error) {
    console.error('publishRecipe failed:', error);
    return false;
  }
}





