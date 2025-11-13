/**
 * Recipe Services - Supabase Integration
 * Handles all recipe CRUD operations and social interactions
 */

import { supabase } from './supabase';
import type { Recipe, RecipeInsert, RecipeUpdate } from 'types/database';
import { isValidUUID } from '@utils/index';
import { createNotification } from './notifications';

const throwIfMetadataColumnsMissing = (error: any) => {
  const message = typeof error?.message === 'string' ? error.message : '';
  // Only throw if error is specifically about our required metadata columns
  // Handle both explicit message matches and code 42703 with empty message (edge case)
  if (error?.code === '42703') {
    const hasColumnError = 
      message.includes('meal_type') ||
      message.includes('spice_level') ||
      message.includes('course_type') ||
      message.includes('custom_tags') ||
      message.includes('caption');
    
    // Also check if message is empty (edge case where column name not in error message)
    const isEmptyMessage = message.trim() === '';
    
    if (hasColumnError || isEmptyMessage) {
      console.error('[Supabase] Recipe metadata columns missing. Run migrations 014 (metadata fields) and 015 (caption) on the active project.');
      throw new Error('Supabase schema is missing recipe metadata columns. Run migrations 014_add_recipe_metadata_fields.sql and 015_add_recipe_caption.sql on your Supabase project, then restart the app.');
    }
  }
};

/**
 * Get a recipe by ID
 */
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
    const { data, error} = await supabase
      .from('recipes')
      .select('id, user_id, title, prompt, description, caption, image_url, ingredients, steps, style, dietary_tags, difficulty, prep_time, cook_time, servings, meal_type, spice_level, course_type, custom_tags, is_public, created_at, updated_at')
      .eq('id', recipeId)
      .single();

    if (error) {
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

/**
 * Like a recipe
 */
export async function likeRecipe(recipeId: string, userId: string): Promise<boolean> {
  try {
    console.log('[likeRecipe] Starting like for recipe:', recipeId, 'user:', userId);

    // Validate UUIDs to prevent database errors with seed recipe IDs
    if (!isValidUUID(recipeId) || !isValidUUID(userId)) {
      console.error('[likeRecipe] Invalid UUIDs:', { recipeId, userId });
      return false;
    }

    // Get recipe owner for notification
    console.log('[likeRecipe] Fetching recipe owner...');
    const { data: recipe, error: recipeError } = await supabase
      .from('recipes')
      .select('user_id')
      .eq('id', recipeId)
      .single();

    if (recipeError) {
      console.error('[likeRecipe] Error fetching recipe:', recipeError);
    } else {
      console.log('[likeRecipe] Recipe owner:', recipe?.user_id);
    }

    console.log('[likeRecipe] Inserting like into database...');
    const { data: likeData, error } = await supabase
      .from('likes')
      .insert([{ recipe_id: recipeId, user_id: userId }])
      .select();

    if (error) {
      console.error('[likeRecipe] Error inserting like:', error);
      console.error('[likeRecipe] Error details:', {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint
      });
      throw new Error(error.message);
    }
    console.log('[likeRecipe] Like inserted successfully:', likeData);

    // Create notification for recipe owner
    if (recipe?.user_id && recipe.user_id !== userId) {
      console.log('[likeRecipe] Creating notification for recipe owner:', recipe.user_id);
      const notificationResult = await createNotification({
        user_id: recipe.user_id,
        type: 'like',
        actor_id: userId,
        recipe_id: recipeId,
      });
      console.log('[likeRecipe] Notification creation result:', notificationResult);
    } else {
      console.log('[likeRecipe] Skipping notification (own recipe or no owner)');
    }

    console.log('[likeRecipe] Like operation completed successfully');
    return true;
  } catch (error) {
    console.error('[likeRecipe] Failed:', error);
    console.error('[likeRecipe] Error details:', {
      message: error.message,
      stack: error.stack
    });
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
      // Handle duplicate key error gracefully (already saved)
      if (error.code === '23505') { // Unique violation
        console.log('Recipe already saved:', { recipeId, userId });
        return true; // Consider it success since the goal is achieved
      }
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

/**
 * Get recipes by user ID
 * @param includePrivate - Include drafts (is_public=false). Default: false (only published)
 */
export async function getUserRecipes(
  userId: string, 
  includePrivate: boolean = false,
  limit: number = 20, 
  offset: number = 0
): Promise<any[]> {
  try {
    if (!isValidUUID(userId)) {
      return [];
    }
    let query = supabase
      .from('recipes')
      .select('id, title, description, caption, image_url, style, difficulty, dietary_tags, prep_time, cook_time, servings, meal_type, spice_level, course_type, custom_tags, is_public, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);
    
    // Filter by is_public unless explicitly including private
    if (!includePrivate) {
      query = query.eq('is_public', true);
    }
    
    const { data, error } = await query;

    if (error) {
      console.error('Error fetching user recipes:', error);
      throwIfMetadataColumnsMissing(error);
      throw new Error(error.message);
    }

    return data || [];
  } catch (error) {
    console.error('getUserRecipes failed:', error);
    return [];
  }
}

/**
 * Get saved recipes for a user
 */
export async function getSavedRecipes(
  userId: string,
  limit: number = 20,
  offset: number = 0
): Promise<Recipe[]> {
  try {
    if (!isValidUUID(userId)) {
      return [];
    }
    const { data, error } = await supabase
      .from('saves')
      .select('recipe_id, recipes(*)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('Error fetching saved recipes:', error);
      throw new Error(error.message);
    }

    // Extract recipes from the join
    const recipes = (data || []).map((item: any) => item.recipes).filter(Boolean);
    return recipes as unknown as Recipe[];
  } catch (error) {
    console.error('getSavedRecipes failed:', error);
    return [];
  }
}

/**
 * Bulk unsave recipes for a user
 */
export async function bulkUnsaveRecipes(
  userId: string,
  recipeIds: string[]
): Promise<{ success: boolean; unsavedCount: number }> {
  try {
    if (!isValidUUID(userId) || recipeIds.length === 0) {
      return { success: false, unsavedCount: 0 };
    }

    // Validate all recipe IDs
    const validRecipeIds = recipeIds.filter(id => isValidUUID(id));
    if (validRecipeIds.length === 0) {
      return { success: false, unsavedCount: 0 };
    }

    const { error, count } = await supabase
      .from('saves')
      .delete()
      .eq('user_id', userId)
      .in('recipe_id', validRecipeIds);

    if (error) {
      console.error('Error bulk unsaving recipes:', error);
      throw new Error(error.message);
    }

    return { success: true, unsavedCount: count || 0 };
  } catch (error) {
    console.error('bulkUnsaveRecipes failed:', error);
    return { success: false, unsavedCount: 0 };
  }
}

/**
 * Get recipe feed using database function
 */
export async function getRecipeFeed(
  userId?: string,
  limit: number = 20,
  offset: number = 0
): Promise<any[]> {
  try {
    const uid = userId && isValidUUID(userId) ? userId : null;
    const { data, error } = await supabase
      .rpc('get_recipe_feed', {
        p_user_id: uid,
        p_limit: limit,
        p_offset: offset
      });

    if (error) {
      console.error('Error fetching recipe feed:', error);
      throw new Error(error.message);
    }

    return data || [];
  } catch (error) {
    console.error('getRecipeFeed failed:', error);
    return [];
  }
}

/**
 * Get recipes from followed users
 */
export async function getFollowingFeed(
  userId: string,
  limit: number = 20,
  offset: number = 0
): Promise<any[]> {
  try {
    if (!isValidUUID(userId)) {
      return [];
    }
    // First, fetch the user IDs being followed
    const { data: followData, error: followError } = await supabase
      .from('follows')
      .select('following_id')
      .eq('follower_id', userId);

    if (followError) {
      console.error('Error fetching following users:', followError);
      throw new Error(followError.message);
    }

    // Ensure followData is an array and extract following IDs
    const followingIds = Array.isArray(followData) 
      ? followData.map(f => f.following_id).filter(id => id != null)
      : [];
    
    // If not following anyone, return empty array
    if (!Array.isArray(followingIds) || followingIds.length === 0) {
      return [];
    }

    // Then query recipes from followed users
    const { data, error } = await supabase
      .from('recipes')
      .select(`
        id,
        user_id,
        title,
        description,
        image_url,
        difficulty,
        style,
        dietary_tags,
        prep_time,
        cook_time,
        servings,
        created_at,
        users!inner (
          username,
          display_name,
          avatar_url
        ),
        likes!left (id),
        saves!left (id)
      `)
      .eq('is_public', true)
      .in('user_id', followingIds)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('Error fetching following feed:', error);
      throw new Error(error.message);
    }

    // Transform the data to match the expected format
    return (data || []).map((recipe: any) => {
      const userInfo = Array.isArray(recipe.users) ? recipe.users[0] : recipe.users;
      return {
        ...recipe,
        author_username: userInfo?.username,
        author_display_name: userInfo?.display_name,
        author_avatar_url: userInfo?.avatar_url,
      likes_count: recipe.likes?.length || 0,
      is_liked: false, // TODO: Check if current user liked this
      is_saved: false, // TODO: Check if current user saved this
      };
    });
  } catch (error) {
    console.error('getFollowingFeed failed:', error);
    return [];
  }
}

/**
 * Search recipes using database function
 */
export async function searchRecipes(
  query: string,
  dietaryTags?: string[],
  style?: string,
  userId?: string,
  limit: number = 20,
  offset: number = 0
): Promise<any[]> {
  try {
    const { data, error } = await supabase
      .rpc('search_recipes', {
        p_query: query || null,
        p_dietary_tags: dietaryTags || null,
        p_style: style || null,
        p_user_id: userId || null,
        p_limit: limit,
        p_offset: offset
      });

    if (error) {
      console.error('Error searching recipes:', error);
      throw new Error(error.message);
    }

    return data || [];
  } catch (error) {
    console.error('searchRecipes failed:', error);
    return [];
  }
}

/**
 * Get trending recipes (most liked/recent)
 */
export async function getTrendingRecipes(
  userId?: string,
  limit: number = 6
): Promise<any[]> {
  try {
    const { data, error } = await supabase
      .rpc('get_recipe_feed', {
        p_user_id: userId || null,
        p_limit: limit,
        p_offset: 0
      });

    if (error) throw new Error(error.message);
    return data || [];
  } catch (error) {
    console.error('getTrendingRecipes failed:', error);
    return [];
  }
}

/**
 * Get trending recipes by growth delta (likes + comments in last N hours)
 * Purpose: Fetch recipes with highest engagement growth in the specified time window
 */
export async function getTrendingRecipesByGrowth(
  userId?: string,
  limit: number = 6,
  hoursWindow: number = 4
): Promise<any[]> {
  try {
    const fourHoursAgo = new Date(Date.now() - hoursWindow * 60 * 60 * 1000).toISOString();

    // Fetch public recipes updated in last 4h with nested likes and comments
    const { data, error } = await supabase
      .from('recipes')
      .select(`
        id,
        title,
        description,
        image_url,
        style,
        author_username:user_id(username),
        author_display_name:user_id(display_name),
        author_avatar_url:user_id(avatar_url),
        prep_time,
        cook_time,
        servings,
        difficulty,
        dietary_tags,
        created_at,
        updated_at,
        likes!left(created_at),
        comments!left(created_at)
      `)
      .eq('is_public', true)
      .gte('updated_at', fourHoursAgo);

    if (error) throw new Error(error.message);
    
    // Compute engagement growth metrics in TypeScript
    const enrichedRecipes = (data || []).map((recipe: any) => {
      const recentLikes = (recipe.likes || []).filter((like: any) => 
        new Date(like.created_at) >= new Date(fourHoursAgo)
      ).length;
      
      const recentComments = (recipe.comments || []).filter((comment: any) => 
        new Date(comment.created_at) >= new Date(fourHoursAgo)
      ).length;
      
      const engagementScore = recentLikes + (recentComments * 2); // Weight comments higher
      
      return {
        id: recipe.id,
        title: recipe.title,
        description: recipe.description,
        image_url: recipe.image_url,
        style: recipe.style,
        author_username: recipe.author_username?.username || 'unknown',
        author_display_name: recipe.author_display_name?.display_name || 'Unknown User',
        author_avatar_url: recipe.author_avatar_url?.avatar_url,
        prep_time: recipe.prep_time,
        cook_time: recipe.cook_time,
        servings: recipe.servings,
        difficulty: recipe.difficulty,
        dietary_tags: recipe.dietary_tags,
        created_at: recipe.created_at,
        updated_at: recipe.updated_at,
        like_count: recipe.likes?.length || 0,
        comment_count: recipe.comments?.length || 0,
        recent_like_count: recentLikes,
        recent_comment_count: recentComments,
        engagement_score: engagementScore,
      };
    });
    
    // Sort by engagement score and return top N
    const sorted = enrichedRecipes
      .sort((a: any, b: any) => b.engagement_score - a.engagement_score)
      .slice(0, limit);
    
    return sorted;
  } catch (error) {
    console.error('getTrendingRecipesByGrowth failed:', error);
    // Fallback to regular trending if growth query fails
    return getTrendingRecipes(userId, limit);
  }
}

/**
 * Get latest recipes from the community
 * Purpose: Fetch the N most recent public recipes ordered by creation date
 */
export async function getLatestRecipes(
  userId?: string,
  limit: number = 3
): Promise<any[]> {
  try {
    // Fetch most recent public recipes
    const { data, error } = await supabase
      .from('recipes')
      .select(`
        id,
        title,
        description,
        image_url,
        style,
        author_username:user_id(username),
        author_display_name:user_id(display_name),
        author_avatar_url:user_id(avatar_url),
        prep_time,
        cook_time,
        servings,
        difficulty,
        dietary_tags,
        created_at,
        updated_at
      `)
      .eq('is_public', true)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw new Error(error.message);
    
    // Flatten author data for consistency with TrendingRecipes component
    const enrichedRecipes = (data || []).map((recipe: any) => {
      return {
        ...recipe,
        author_username: recipe.author_username?.username,
        author_display_name: recipe.author_display_name?.display_name,
        author_avatar_url: recipe.author_avatar_url?.avatar_url,
      };
    });
    
    return enrichedRecipes;
  } catch (error) {
    console.error('getLatestRecipes failed:', error);
    return [];
  }
}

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
    const originalRecipe = await getRecipeById(remixData.original_recipe_id);
    return originalRecipe;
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
