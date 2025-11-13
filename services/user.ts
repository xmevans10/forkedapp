import { supabase } from './supabase';
import type { User, UserUpdate, UserOnboardingUpdate, PaginatedResponse } from '@types';
import { containsProfanity } from '@utils/security';

export interface UserServiceResponse<T> {
  data?: T;
  error?: Error;
}

export interface UserStats {
  recipeCount: number;
  followersCount: number;
  followingCount: number;
  totalLikes: number;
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
    const { data, error, count } = await supabase
      .rpc('get_user_liked_recipes', {
        p_user_id: userId,
        p_limit: limit,
        p_offset: offset
      });

    if (error) {
      console.error('[getUserLikedRecipes] RPC failed, falling back to client query:', error);
      // Fallback to client query if RPC doesn't exist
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
      const recipeIds = likesData.map(r => r.id);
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
