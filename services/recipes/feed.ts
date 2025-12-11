/**
 * Recipe Feed Queries
 * Feed, search, and trending recipe operations
 */

import { supabase } from '../supabase';
import { isValidUUID } from '@utils/index';
import { getRecipeFeed as getRecipeFeedV1 } from './feed-v1';

/**
 * Get recipe feed using lightweight FYP algorithm
 * This is the main entry point used by the app
 */
export async function getRecipeFeed(
  userId?: string,
  limit: number = 20,
  offset: number = 0
): Promise<any[]> {
  // Use the new lightweight FYP algorithm
  return getRecipeFeedV1(userId, limit, offset, true);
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
        likes!left (
          id,
          user_id
        ),
        saves!left (
          id,
          user_id
        )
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
      const likesArray = Array.isArray(recipe.likes) ? recipe.likes : [];
      const savesArray = Array.isArray(recipe.saves) ? recipe.saves : [];
      const likedByViewer = likesArray.some((like: any) => like?.user_id === userId);
      const savedByViewer = savesArray.some((save: any) => save?.user_id === userId);

      return {
        ...recipe,
        author_username: userInfo?.username,
        author_display_name: userInfo?.display_name,
        author_avatar_url: userInfo?.avatar_url,
        likes_count: likesArray.length,
        is_liked: likedByViewer,
        is_saved: savedByViewer,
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




