import { supabase } from './supabase';
import type { User, UserUpdate, UserOnboardingUpdate, PaginatedResponse } from '@types';
import { containsProfanity } from '@utils/security';

export interface UserServiceResponse<T> {
  data?: T;
  error?: Error;
}

export interface UserStats {
  recipes_count: number;
  followers_count: number;
  following_count: number;
  total_likes_received: number;
}

/**
 * Get user profile by ID
 */
export const getUserById = async (userId: string): Promise<UserServiceResponse<User>> => {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) {
      return { error: new Error(error.message) };
    }

    return { data };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error('unknown error occurred') };
  }
};

/**
 * Get user profile by username
 */
export const getUserByUsername = async (username: string): Promise<UserServiceResponse<User>> => {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('username', username)
      .single();

    if (error) {
      return { error: new Error(error.message) };
    }

    return { data };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error('unknown error occurred') };
  }
};

/**
 * Update user profile
 */
export const updateUserProfile = async (
  userId: string,
  updates: UserUpdate
): Promise<UserServiceResponse<User>> => {
  try {
    // Get current user to check if username changed
    const { data: currentUser, error: fetchError } = await supabase
      .from('users')
      .select('username, last_username_change_at')
      .eq('id', userId)
      .single();

    if (fetchError) {
      return { error: new Error(fetchError.message) };
    }

    // Validate NSFW content in username and display_name
    if (updates.username !== undefined && containsProfanity(updates.username)) {
      return { error: new Error('Username contains inappropriate content. Please choose a different username.') };
    }

    if (updates.display_name !== undefined && containsProfanity(updates.display_name)) {
      return { error: new Error('Display name contains inappropriate content. Please choose a different name.') };
    }

    // Check username change limit (1 per month)
    if (updates.username !== undefined && updates.username !== currentUser?.username) {
      const lastChange = currentUser?.last_username_change_at;

      if (lastChange) {
        const lastChangeDate = new Date(lastChange);
        const now = new Date();
        const daysSinceLastChange = Math.floor((now.getTime() - lastChangeDate.getTime()) / (1000 * 60 * 60 * 24));

        if (daysSinceLastChange < 30) {
          const daysRemaining = 30 - daysSinceLastChange;
          return {
            error: new Error(`You can only change your username once per month. You can change it again in ${daysRemaining} day${daysRemaining !== 1 ? 's' : ''}.`)
          };
        }
      }

      // Update last_username_change_at when username changes
      updates.last_username_change_at = new Date().toISOString();
    }

    const { data, error } = await supabase
      .from('users')
      .update(updates)
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      return { error: new Error(error.message) };
    }

    return { data };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error('unknown error occurred') };
  }
};

/**
 * Convert file/blob to base64 string
 */
async function fileToBase64(file: File | Blob | Uint8Array): Promise<string> {
  let uint8Array: Uint8Array;

  if (file instanceof Uint8Array) {
    uint8Array = file;
  } else {
    // For File or Blob, read as array buffer then convert
    const arrayBuffer = await file.arrayBuffer();
    uint8Array = new Uint8Array(arrayBuffer);
  }

  // Convert Uint8Array to base64 efficiently
  // Use chunking for large arrays to avoid stack overflow
  const chunkSize = 0x8000; // 32KB chunks
  let binary = '';

  for (let i = 0; i < uint8Array.length; i += chunkSize) {
    const chunk = uint8Array.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }

  return btoa(binary);
}

/**
 * Moderate image using Edge Function
 */
async function moderateImage(imageBase64: string): Promise<{ safe: boolean; reason?: string }> {
  try {
    const { data, error } = await supabase.functions.invoke('moderate-image', {
      body: { imageBase64 },
    });

    if (error) {
      console.error('[Moderation] Edge Function error:', error);
      // Fail open on errors
      return { safe: true };
    }

    return data || { safe: true };
  } catch (error) {
    console.error('[Moderation] Error calling moderation function:', error);
    // Fail open on errors
    return { safe: true };
  }
}

/**
 * Upload user avatar
 */
export const uploadAvatar = async (
  userId: string,
  file: File | Blob | Uint8Array
): Promise<UserServiceResponse<string>> => {
  try {
    // Moderate image before uploading
    const imageBase64 = await fileToBase64(file);
    const moderationResult = await moderateImage(imageBase64);

    if (!moderationResult.safe) {
      return {
        error: new Error(moderationResult.reason || 'Image contains inappropriate content. Please choose a different image.')
      };
    }

    const fileExt = file instanceof File ? file.name.split('.').pop() : 'jpg';
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`;
    // Store avatars under <userId>/... so Supabase storage policies pass
    const filePath = `${userId}/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(filePath, file, {
        cacheControl: '31536000, immutable',
        upsert: true,
      });

    if (uploadError) {
      return { error: new Error(uploadError.message) };
    }

    const { data: { publicUrl } } = supabase.storage
      .from('avatars')
      .getPublicUrl(filePath);

    // Update user profile with new avatar URL
    const updateResult = await updateUserProfile(userId, { avatar_url: publicUrl });

    if (updateResult.error) {
      return { error: updateResult.error };
    }

    return { data: publicUrl };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error('unknown error occurred') };
  }
};

/**
 * Get user's recipes with pagination
 */
export const getUserRecipes = async (
  userId: string,
  limit: number = 20,
  offset: number = 0
): Promise<UserServiceResponse<PaginatedResponse<any>>> => {
  try {
    const { data, error, count } = await supabase
      .from('recipes')
      .select(`
        *,
        users!inner (
          username,
          display_name,
          avatar_url
        )
      `, { count: 'exact' })
      .eq('user_id', userId)
      .eq('is_public', true)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      return { error: new Error(error.message) };
    }

    // Transform to flatten user data
    const transformedData = (data || []).map((recipe: any) => {
      const userInfo = Array.isArray(recipe.users) ? recipe.users[0] : recipe.users;
      return {
        ...recipe,
        author_username: userInfo?.username,
        author_display_name: userInfo?.display_name,
        author_avatar_url: userInfo?.avatar_url,
      };
    });

    return {
      data: {
        data: transformedData,
        page: Math.floor(offset / limit) + 1,
        pageSize: limit,
        totalCount: count || 0,
        hasMore: (count || 0) > offset + limit,
      }
    };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error('unknown error occurred') };
  }
};

/**
 * Get recipes liked by user with pagination
 */
export const getUserLikedRecipes = async (
  userId: string,
  limit: number = 20,
  offset: number = 0
): Promise<UserServiceResponse<PaginatedResponse<any>>> => {
  try {
    // Use raw SQL to ensure proper ordering by likes.created_at
    console.log('[getUserLikedRecipes] Fetching liked recipes for user:', userId, 'limit:', limit, 'offset:', offset);
    let data: any[] | null, count: number | null, error: Error | null;

    // Try RPC first
    const rpcResult = await supabase.rpc('get_liked_recipes', {
      p_user_id: userId,
      p_limit: limit,
      p_offset: offset
    });

    if (rpcResult.error) {
      console.log('[getUserLikedRecipes] RPC failed, falling back to direct query:', rpcResult.error);
      // Fallback to direct query
      const fallbackResult = await supabase
        .from('recipes')
        .select(`
          *,
          users!inner (
            username,
            display_name,
            avatar_url
          ),
          likes!inner(user_id)
        `, { count: 'exact' })
        .eq('likes.user_id', userId)
        .eq('is_public', true)
        .order('created_at', { ascending: false, foreignTable: 'likes' })
        .range(offset, offset + limit - 1);

      if (fallbackResult.error) {
        return { error: new Error(fallbackResult.error.message) };
      }

      data = fallbackResult.data;
      count = fallbackResult.count;
      error = fallbackResult.error;
    } else {
      data = rpcResult.data;
      count = null; // RPC might not return total count depending on implementation, or we need to fetch it separately if needed
      error = null;
      console.log('[getUserLikedRecipes] RPC succeeded, returned', data?.length || 0, 'recipes');
    }

    if (error) {
      return { error: new Error(error.message) };
    }

    // Transform to flatten user data
    const transformedData = (data || []).map((recipe: any) => {
      const userInfo = Array.isArray(recipe.users) ? recipe.users[0] : recipe.users;
      return {
        ...recipe,
        author_username: userInfo?.username,
        author_display_name: userInfo?.display_name,
        author_avatar_url: userInfo?.avatar_url,
      };
    });

    return {
      data: {
        data: transformedData,
        page: Math.floor(offset / limit) + 1,
        pageSize: limit,
        totalCount: count || 0,
        hasMore: (count || 0) > offset + limit,
      }
    };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error('unknown error occurred') };
  }
};

/**
 * Get recipes saved by user with pagination
 */
export const getUserSavedRecipes = async (
  userId: string,
  limit: number = 20,
  offset: number = 0
): Promise<UserServiceResponse<PaginatedResponse<any>>> => {
  try {
    const { data, error, count } = await supabase
      .from('saves')
      .select(`
        recipe_id,
        recipes (
          *,
          users (
            username,
            display_name,
            avatar_url
          )
        )
      `, { count: 'exact' })
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      return { error: new Error(error.message) };
    }

    // Transform to extract recipes with author data
    const transformedData = (data || [])
      .map((item: any) => {
        const recipe = item.recipes;
        if (!recipe) return null;
        const userInfo = Array.isArray(recipe.users) ? recipe.users[0] : recipe.users;
        return {
          ...recipe,
          author_username: userInfo?.username,
          author_display_name: userInfo?.display_name,
          author_avatar_url: userInfo?.avatar_url,
        };
      })
      .filter(Boolean);

    return {
      data: {
        data: transformedData,
        page: Math.floor(offset / limit) + 1,
        pageSize: limit,
        totalCount: count || 0,
        hasMore: (count || 0) > offset + limit,
      }
    };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error('unknown error occurred') };
  }
};

/**
 * Get recipes commented on by user with pagination
 */
export const getUserCommentedRecipes = async (
  userId: string,
  limit: number = 20,
  offset: number = 0
): Promise<UserServiceResponse<PaginatedResponse<any>>> => {
  try {
    // Get comments with their recipes - include comment data (id, text, timestamp)
    const { data, error, count } = await supabase
      .from('comments')
      .select(`
        id,
        comment_text,
        created_at,
        recipe_id,
        recipes!inner (
          *,
          users!inner (
            username,
            display_name,
            avatar_url
          )
        )
      `, { count: 'exact' })
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      return { error: new Error(error.message) };
    }

    // Transform to include comment data with recipe
    // Filter to only public recipes
    const transformedData = (data || [])
      .filter((item: any) => {
        const recipe = item.recipes;
        return recipe && recipe.is_public;
      })
      .map((item: any) => {
        const recipe = item.recipes;
        const userInfo = Array.isArray(recipe.users) ? recipe.users[0] : recipe.users;
        return {
          ...recipe,
          author_username: userInfo?.username,
          author_display_name: userInfo?.display_name,
          author_avatar_url: userInfo?.avatar_url,
          // Include comment data
          comment_id: item.id,
          comment_text: item.comment_text,
          comment_created_at: item.created_at,
        };
      });

    return {
      data: {
        data: transformedData,
        page: Math.floor(offset / limit) + 1,
        pageSize: limit,
        totalCount: count || 0,
        hasMore: (count || 0) > offset + limit,
      }
    };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error('unknown error occurred') };
  }
};

/**
 * Get recipes forked by user with pagination
 * Returns recipes that the user created which are forks (remixes) of other recipes
 */
export const getUserForkedRecipes = async (
  userId: string,
  limit: number = 20,
  offset: number = 0
): Promise<UserServiceResponse<PaginatedResponse<any>>> => {
  try {
    // First, get all remix records where the remixed recipe belongs to this user
    const { data: remixData, error: remixError } = await supabase
      .from('remixes')
      .select('remixed_recipe_id')
      .order('created_at', { ascending: false });

    if (remixError) {
      return { error: new Error(remixError.message) };
    }

    if (!remixData || remixData.length === 0) {
      return {
        data: {
          data: [],
          page: 1,
          pageSize: limit,
          totalCount: 0,
          hasMore: false,
        }
      };
    }

    // Get the recipe IDs that are forks
    const forkedRecipeIds = remixData.map((r: any) => r.remixed_recipe_id);

    // Now get the recipes that are forks AND belong to this user
    const { data, error, count } = await supabase
      .from('recipes')
      .select(`
        *,
        users!inner (
          username,
          display_name,
          avatar_url
        )
      `, { count: 'exact' })
      .eq('user_id', userId)
      .eq('is_public', true)
      .in('id', forkedRecipeIds)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      return { error: new Error(error.message) };
    }

    // Transform to flatten user data
    const transformedData = (data || []).map((recipe: any) => {
      const userInfo = Array.isArray(recipe.users) ? recipe.users[0] : recipe.users;
      return {
        ...recipe,
        author_username: userInfo?.username,
        author_display_name: userInfo?.display_name,
        author_avatar_url: userInfo?.avatar_url,
      };
    });

    return {
      data: {
        data: transformedData,
        page: Math.floor(offset / limit) + 1,
        pageSize: limit,
        totalCount: count || 0,
        hasMore: (count || 0) > offset + limit,
      }
    };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error('unknown error occurred') };
  }
};

/**
 * Get user statistics
 */
export const getUserStats = async (userId: string): Promise<UserServiceResponse<UserStats>> => {
  try {
    // Get recipe count
    const { count: recipeCount, error: recipeError } = await supabase
      .from('recipes')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId);

    if (recipeError) {
      return { error: new Error(recipeError.message) };
    }

    // Get followers count
    const { count: followersCount, error: followersError } = await supabase
      .from('follows')
      .select('id', { count: 'exact', head: true })
      .eq('following_id', userId);

    if (followersError) {
      return { error: new Error(followersError.message) };
    }

    // Get following count
    const { count: followingCount, error: followingError } = await supabase
      .from('follows')
      .select('id', { count: 'exact', head: true })
      .eq('follower_id', userId);

    if (followingError) {
      return { error: new Error(followingError.message) };
    }

    // Get total likes (sum of all recipe likes)
    const { data: likesData, error: likesError } = await supabase
      .from('recipes')
      .select('id')
      .eq('user_id', userId);

    if (likesError) {
      return { error: new Error(likesError.message) };
    }

    let totalLikes = 0;
    if (likesData && likesData.length > 0) {
      const recipeIds = likesData.map((r: any) => r.id);
      const { count: likesCount, error: likesCountError } = await supabase
        .from('likes')
        .select('*', { count: 'exact', head: true })
        .in('recipe_id', recipeIds);

      if (!likesCountError) {
        totalLikes = likesCount || 0;
      }
    }

    return {
      data: {
        recipes_count: recipeCount || 0,
        followers_count: followersCount || 0,
        following_count: followingCount || 0,
        total_likes_received: totalLikes,
      }
    };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error('unknown error occurred') };
  }
};

/**
 * Check if username is available
 */
export const checkUsernameAvailability = async (username: string): Promise<UserServiceResponse<boolean>> => {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('id')
      .eq('username', username)
      .maybeSingle();

    if (error) {
      return { error: new Error(error.message) };
    }

    // Username is available if no user found with that username
    return { data: !data };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error('unknown error occurred') };
  }
};

/**
 * Update dietary preferences
 */
export const updateDietaryPreferences = async (
  userId: string,
  preferences: string[]
): Promise<UserServiceResponse<User>> => {
  try {
    const { data, error } = await supabase
      .from('users')
      .update({ dietary_preferences: preferences })
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      return { error: new Error(error.message) };
    }

    return { data };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error('unknown error occurred') };
  }
};

/**
 * Complete onboarding and update all onboarding fields
 */
export const completeOnboarding = async (
  userId: string,
  updates: UserOnboardingUpdate
): Promise<UserServiceResponse<User>> => {
  try {
    const { data, error } = await supabase
      .from('users')
      .update(updates)
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      return { error: new Error(error.message) };
    }

    return { data };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error('unknown error occurred') };
  }
};

/**
 * Upload user cover/banner image
 */
export const uploadCover = async (
  userId: string,
  file: File | Blob | Uint8Array
): Promise<UserServiceResponse<string>> => {
  try {
    // Moderate image before uploading
    const imageBase64 = await fileToBase64(file);
    const moderationResult = await moderateImage(imageBase64);

    if (!moderationResult.safe) {
      return {
        error: new Error(moderationResult.reason || 'Image contains inappropriate content. Please choose a different image.')
      };
    }

    const fileExt = file instanceof File ? file.name.split('.').pop() : 'jpg';
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`;
    // Store covers under <userId>/... so Supabase storage policies pass
    const filePath = `${userId}/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('covers')
      .upload(filePath, file, {
        upsert: true,
      });

    if (uploadError) {
      return { error: new Error(uploadError.message) };
    }

    const { data: { publicUrl } } = supabase.storage
      .from('covers')
      .getPublicUrl(filePath);

    // Update user profile with new cover URL
    const updateResult = await updateUserProfile(userId, { cover_url: publicUrl });

    if (updateResult.error) {
      return { error: updateResult.error };
    }

    return { data: publicUrl };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error('unknown error occurred') };
  }
};

/**
 * Search users by username for mention autocomplete
 */
export const searchUsersByUsername = async (
  query: string,
  limit: number = 10
): Promise<UserServiceResponse<User[]>> => {
  try {
    if (!query.trim()) {
      return { data: [] };
    }

    const { data, error } = await supabase
      .from('users')
      .select('id, username, display_name, avatar_url')
      .ilike('username', `${query}%`)
      .limit(limit);

    if (error) {
      return { error: new Error(error.message) };
    }

    return { data: data || [] };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error('unknown error occurred') };
  }
};

/**
 * Get cooking stats for a user
 * Fetches completion events and calculates cooking statistics
 */
export const getUserCookingStats = async (userId: string) => {
  try {
    const { data, error } = await supabase
      .from('recipe_completion_events')
      .select('recipe_id, completed_at, duration_ms, history_id')
      .eq('user_id', userId)
      .order('completed_at', { ascending: false })
      .limit(1000); // Limit to most recent 1000 completions

    if (error) {
      return { error: new Error(error.message) };
    }

    if (!data || data.length === 0) {
      return {
        data: {
          totalCookedRecipes: 0,
          currentStreak: 0,
          lastCookedAt: null,
          hasHistory: false,
        }
      };
    }

    // Deduplicate by history_id
    const deduplicatedData = Array.from(
      new Map(data.map((row: any) => [row.history_id, row])).values()
    );

    // Transform to completion history items
    const completionHistory = deduplicatedData.map((row: any) => ({
      historyId: row.history_id as string,
      recipeId: row.recipe_id as string,
      completedAt: new Date(row.completed_at).getTime(),
      durationMs: typeof row.duration_ms === 'number' && Number.isFinite(row.duration_ms) ? row.duration_ms : 0,
      source: 'synced' as const,
      supabaseSyncState: 'synced' as const,
    }));

    // Calculate stats
    const uniqueRecipes = new Set(completionHistory.map(item => item.recipeId));
    const totalCookedRecipes = uniqueRecipes.size;

    // Calculate streak
    let currentStreak = 0;
    const sortedHistory = [...completionHistory].sort((a, b) => b.completedAt - a.completedAt);

    if (sortedHistory.length > 0) {
      const now = Date.now();
      const oneDayMs = 24 * 60 * 60 * 1000;
      const today = new Date(now).setHours(0, 0, 0, 0);
      const yesterday = today - oneDayMs;

      let checkDate = today;
      const datesSeen = new Set<number>();

      for (const item of sortedHistory) {
        const itemDate = new Date(item.completedAt).setHours(0, 0, 0, 0);

        if (datesSeen.has(itemDate)) continue;
        datesSeen.add(itemDate);

        if (itemDate === checkDate || itemDate === checkDate - oneDayMs) {
          currentStreak++;
          checkDate = itemDate - oneDayMs;
        } else if (itemDate < checkDate - oneDayMs) {
          break;
        }
      }

      // Only count as streak if it includes today or yesterday
      if (sortedHistory[0].completedAt < yesterday) {
        currentStreak = 0;
      }
    }

    return {
      data: {
        totalCookedRecipes,
        currentStreak,
        lastCookedAt: sortedHistory.length > 0 ? sortedHistory[0].completedAt : null,
        hasHistory: completionHistory.length > 0,
      }
    };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error('unknown error occurred') };
  }
};

