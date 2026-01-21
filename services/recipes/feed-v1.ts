/**
 * V1 Feed Service - Personalized For You Feed with Lightweight FYP Algorithm
 * Uses simple scoring with time-of-day bias and user interest matching
 */

import { supabase } from '../supabase';
import { UUID } from '../../types/database';
import { getSimpleFYPFeed } from '../recommendation/simple-fyp';
import { isValidUUID } from '@utils/index';

/**
 * Get personalized For You feed using the lightweight FYP algorithm
 * Falls back to recency-based if ranking fails
 */
export async function getRecipeFeedV1(
  userId?: string,
  limit: number = 20,
  offset: number = 0,
  fallbackToRecency: boolean = true
): Promise<any[]> {
  try {
    const uid = userId && isValidUUID(userId) ? (userId as UUID) : undefined;

    // Generate personalized feed using lightweight FYP algorithm
    // For pagination, request enough to skip offset and return limit
    const totalNeeded = offset + limit;
    const rankedRecipeIds = await getSimpleFYPFeed(uid, totalNeeded);

    // Slice to get the page we need
    const pageRecipeIds = rankedRecipeIds.slice(offset, offset + limit);

    if (pageRecipeIds.length === 0) {
      if (fallbackToRecency) {
        return getRecipeFeedRecency(uid, limit, offset);
      }
      return [];
    }

    // Fetch full recipe data for the page IDs only
    const { data: recipes, error } = await supabase
      .from('recipes')
      .select(`
        id,
        user_id,
        title,
        description,
        prompt,
        image_url,
        style,
        difficulty,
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
        remixes!left (id)
      `)
      .in('id', pageRecipeIds)
      .eq('is_public', true);

    if (error) {
      console.error('Error fetching recipe data:', error);
      if (fallbackToRecency) {
        return getRecipeFeedRecency(uid, limit, offset);
      }
      return [];
    }

    if (!recipes) return [];

    // Order results by the ranked order (maintain ranking position)
    const idToRank = new Map(pageRecipeIds.map((id: UUID, idx: number) => [id, idx]));
    const orderedRecipes = recipes.sort((a: any, b: any) => {
      const rankA = idToRank.get(a.id) ?? Infinity;
      const rankB = idToRank.get(b.id) ?? Infinity;
      return rankA - rankB;
    });

    // Transform to match expected format
    return transformRecipesToFeedFormat(orderedRecipes);
  } catch (error) {
    console.error('getRecipeFeedV1 failed:', error);
    if (fallbackToRecency) {
      const uid = userId && isValidUUID(userId) ? (userId as UUID) : undefined;
      return getRecipeFeedRecency(uid, limit, offset);
    }
    return [];
  }
}

/**
 * Fallback: Get recipes by recency (previous algorithm)
 */
async function getRecipeFeedRecency(
  userId: UUID | undefined,
  limit: number = 20,
  offset: number = 0
): Promise<any[]> {
  const { data, error } = await supabase
    .rpc('get_recipe_feed', {
      p_user_id: userId || null,
      p_limit: limit,
      p_offset: offset,
    });

  if (error) {
    console.error('Error fetching recency feed:', error);
    return [];
  }

  return data || [];
}

/**
 * Transform raw recipe data to feed response format
 */
function transformRecipesToFeedFormat(recipes: any[]): any[] {
  return recipes.map(recipe => {
    const userInfo = Array.isArray(recipe.users) ? recipe.users[0] : recipe.users;
    return {
      id: recipe.id,
      user_id: recipe.user_id,
      title: recipe.title,
      description: recipe.description,
      prompt: recipe.prompt,
      image_url: recipe.image_url,
      style: recipe.style,
      difficulty: recipe.difficulty,
      dietary_tags: recipe.dietary_tags,
      prep_time: recipe.prep_time,
      cook_time: recipe.cook_time,
      servings: recipe.servings,
      created_at: recipe.created_at,
      author_username: userInfo?.username,
      author_display_name: userInfo?.display_name,
      author_avatar_url: userInfo?.avatar_url,
      likes_count: recipe.likes?.length || 0,
      remixes_count: recipe.remixes?.length || 0,
      is_liked: false, // Would need to join with current user's likes
      is_saved: false, // Would need to join with current user's saves
    };
  });
}

export async function getRecipeFeed(
  userId?: string,
  limit: number = 20,
  offset: number = 0,
  useV1: boolean = true  // Changed to true to enable lightweight FYP by default
): Promise<any[]> {
  if (useV1) {
    return getRecipeFeedV1(userId, limit, offset);
  } else {
    return getRecipeFeedRecency(
      userId && isValidUUID(userId) ? (userId as UUID) : undefined,
      limit,
      offset
    );
  }
}




