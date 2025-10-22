import { supabase } from './supabase';
import type { PaginatedResponse } from '@types';
import { createNotification } from './notifications';

export interface SocialServiceResponse<T> {
  data?: T;
  error?: Error;
}

/**
 * Follow a user
 */
export const followUser = async (userId: string): Promise<SocialServiceResponse<void>> => {
  try {
    // Get current user
    const { data: { user: currentUser } } = await supabase.auth.getUser();

    if (!currentUser) {
      return { error: new Error('You must be logged in to follow users') };
    }

    // Check if already following
    const { data: existingFollow } = await supabase
      .from('follows')
      .select('id')
      .eq('follower_id', currentUser.id)
      .eq('following_id', userId)
      .single();

    if (existingFollow) {
      return { error: new Error('You are already following this user') };
    }

    // Create follow relationship
    const { error } = await supabase
      .from('follows')
      .insert({
        follower_id: currentUser.id,
        following_id: userId,
      });

    if (error) {
      return { error: new Error(error.message) };
    }

    // Create notification for the user being followed
    await createNotification({
      user_id: userId,
      type: 'follow',
      actor_id: currentUser.id,
    });

    return { data: undefined };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error('Unknown error occurred') };
  }
};

/**
 * Unfollow a user
 */
export const unfollowUser = async (userId: string): Promise<SocialServiceResponse<void>> => {
  try {
    // Get current user
    const { data: { user: currentUser } } = await supabase.auth.getUser();

    if (!currentUser) {
      return { error: new Error('You must be logged in to unfollow users') };
    }

    // Remove follow relationship
    const { error } = await supabase
      .from('follows')
      .delete()
      .eq('follower_id', currentUser.id)
      .eq('following_id', userId);

    if (error) {
      return { error: new Error(error.message) };
    }

    return { data: undefined };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error('Unknown error occurred') };
  }
};

/**
 * Check if current user is following a user
 */
export const isFollowing = async (userId: string): Promise<SocialServiceResponse<boolean>> => {
  try {
    // Get current user
    const { data: { user: currentUser } } = await supabase.auth.getUser();

    if (!currentUser) {
      return { data: false };
    }

    const { data, error } = await supabase
      .from('follows')
      .select('id')
      .eq('follower_id', currentUser.id)
      .eq('following_id', userId)
      .single();

    if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
      return { error: new Error(error.message) };
    }

    return { data: !!data };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error('Unknown error occurred') };
  }
};

/**
 * Get followers of a user with pagination
 */
export const getFollowers = async (
  userId: string,
  limit: number = 20,
  offset: number = 0
): Promise<SocialServiceResponse<PaginatedResponse<any>>> => {
  try {
    const { data, error, count } = await supabase
      .from('follows')
      .select(`
        follower_id,
        created_at,
        users!follows_follower_id_fkey (
          id,
          username,
          display_name,
          avatar_url,
          bio
        )
      `)
      .eq('following_id', userId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      return { error: new Error(error.message) };
    }

    return {
      data: {
        data: data || [],
        page: Math.floor(offset / limit) + 1,
        pageSize: limit,
        totalCount: count || 0,
        hasMore: (count || 0) > offset + limit,
      }
    };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error('Unknown error occurred') };
  }
};

/**
 * Get users that a user is following with pagination
 */
export const getFollowing = async (
  userId: string,
  limit: number = 20,
  offset: number = 0
): Promise<SocialServiceResponse<PaginatedResponse<any>>> => {
  try {
    const { data, error, count } = await supabase
      .from('follows')
      .select(`
        following_id,
        created_at,
        users!follows_following_id_fkey (
          id,
          username,
          display_name,
          avatar_url,
          bio
        )
      `)
      .eq('follower_id', userId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      return { error: new Error(error.message) };
    }

    return {
      data: {
        data: data || [],
        page: Math.floor(offset / limit) + 1,
        pageSize: limit,
        totalCount: count || 0,
        hasMore: (count || 0) > offset + limit,
      }
    };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error('Unknown error occurred') };
  }
};

/**
 * Get follow suggestions for current user (users with similar interests)
 */
export const getFollowSuggestions = async (
  limit: number = 10
): Promise<SocialServiceResponse<any[]>> => {
  try {
    // Get current user
    const { data: { user: currentUser } } = await supabase.auth.getUser();

    if (!currentUser) {
      return { data: [] };
    }

    // Get users who have liked similar recipes or have similar recipe styles
    // This is a simplified implementation - in a real app you'd use more sophisticated algorithms
    const { data, error } = await supabase
      .from('users')
      .select(`
        id,
        username,
        display_name,
        avatar_url,
        bio,
        created_at
      `)
      .neq('id', currentUser.id)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      return { error: new Error(error.message) };
    }

    return { data: data || [] };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error('Unknown error occurred') };
  }
};
