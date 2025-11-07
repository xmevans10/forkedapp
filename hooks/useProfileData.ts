import { useState, useCallback, useEffect } from 'react';
import { getUserStats, getUserLikedRecipes, type UserStats } from '@services/user';
import { supabase } from '@services/supabase';
import { useRecipeCounts } from './useRecipeCounts';

interface UseProfileDataReturn {
  stats: UserStats | null;
  userCreatedRecipes: any[];
  userSavedRecipes: any[];
  isLoadingStats: boolean;
  isLoadingRecipes: boolean;
  counts: { total: number; published: number; drafts: number; localPending: number };
  loadUserData: () => Promise<void>;
}

export function useProfileData(userId?: string): UseProfileDataReturn {
  const [stats, setStats] = useState<UserStats | null>(null);
  const [userCreatedRecipes, setUserCreatedRecipes] = useState<any[]>([]);
  const [userSavedRecipes, setUserSavedRecipes] = useState<any[]>([]);
  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const [isLoadingRecipes, setIsLoadingRecipes] = useState(false);

  // Get counts from hook
  const { counts } = useRecipeCounts(userId);

  // Load user recipes, stats, and billing data
  const loadUserData = useCallback(async () => {
    if (!userId) {
      setIsLoadingStats(false);
      setIsLoadingRecipes(false);
      return;
    }

    setIsLoadingStats(true);
    setIsLoadingRecipes(true);

    try {
      // Fetch stats
      const { data: statsData, error: statsError } = await getUserStats(userId);
      if (statsError) {
        console.error('Error fetching stats:', statsError);
      } else if (statsData) {
        setStats(statsData);
      }

      // Fetch user's PUBLISHED recipes only
      const { data, error } = await supabase
        .from('recipes')
        .select(
          'id, title, description, image_url, style, difficulty, dietary_tags, prep_time, cook_time, servings, is_public, created_at, ingredients, steps, prompt, user_id'
        )
        .eq('user_id', userId)
        .eq('is_public', true)
        .order('created_at', { ascending: false })
        .range(0, 49);

      if (error) {
        console.error('Error fetching created recipes:', error);
      } else if (data) {
        setUserCreatedRecipes(data);
      }

      // Fetch user's liked recipes
      const { data: likedRecipesData, error: likedError } = await getUserLikedRecipes(userId);
      if (likedError) {
        console.error('Error fetching liked recipes:', likedError);
      } else if (likedRecipesData) {
        setUserSavedRecipes(likedRecipesData.data);
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    } finally {
      setIsLoadingStats(false);
      setIsLoadingRecipes(false);
    }
  }, [userId]);

  // Fetch stats and recipes from Supabase
  useEffect(() => {
    loadUserData();
  }, [userId, loadUserData]);

  return {
    stats,
    userCreatedRecipes,
    userSavedRecipes,
    isLoadingStats,
    isLoadingRecipes,
    counts,
    loadUserData,
  };
}







