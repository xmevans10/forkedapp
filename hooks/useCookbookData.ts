import { useState, useCallback, useEffect, useRef } from 'react';
import { getUserRecipes, getSavedRecipes } from '@services/recipes';
import { supabase } from '@services/supabase';
import { useDrafts } from './useDrafts';
import { useRecipeCounts } from './useRecipeCounts';
import type { Recipe } from '@types';

interface UseCookbookDataReturn {
  savedRecipes: Recipe[];
  draftRecipes: Recipe[];
  isLoading: boolean;
  counts: { drafts: number; saved: number; localPending: number };
  refetch: () => Promise<void>;
}

export function useCookbookData(userId?: string): UseCookbookDataReturn {
  const [savedRecipes, setSavedRecipes] = useState<Recipe[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Get draft recipes from hook
  const { drafts: draftRecipes, loading: draftsLoading, refetch: refetchDrafts } = useDrafts(userId);

  // Get counts from hook
  const { counts } = useRecipeCounts(userId);

  // Store channel references for cleanup
  const recipesChannelRef = useRef<any>(null);
  const savesChannelRef = useRef<any>(null);

  // Fetch saved recipes
  const fetchSaved = useCallback(async () => {
    if (!userId) return;

    setIsLoading(true);
    try {
      const saved = await getSavedRecipes(userId);
      setSavedRecipes(saved);
    } catch (error) {
      console.error('Error fetching saved recipes:', error);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchSaved();
  }, [fetchSaved]);

  const refetch = useCallback(async () => {
    await Promise.all([
      fetchSaved(),
      refetchDrafts(),
    ]);
  }, [fetchSaved, refetchDrafts]);

  // Set up real-time subscriptions for cookbook updates
  useEffect(() => {
    if (!userId) return;

    try {
      // Subscribe to user's recipe changes (drafts)
      const recipesChannel = supabase
        .channel(`user-recipes:${userId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'recipes',
            filter: `user_id=eq.${userId}`,
          },
          async () => {
            console.log('[useCookbookData] Recipe change detected, refetching...');
            await refetchDrafts();
          }
        )
        .subscribe();

      recipesChannelRef.current = recipesChannel;

      // Subscribe to saved recipes changes
      const savesChannel = supabase
        .channel(`user-saves:${userId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'saves',
            filter: `user_id=eq.${userId}`,
          },
          async () => {
            console.log('[useCookbookData] Saved recipe change detected, refetching...');
            await fetchSaved();
          }
        )
        .subscribe();

      savesChannelRef.current = savesChannel;
    } catch (error) {
      console.error('[useCookbookData] Error setting up realtime subscriptions:', error);
    }

    // Cleanup subscriptions on unmount or userId change
    return () => {
      if (recipesChannelRef.current) {
        supabase.removeChannel(recipesChannelRef.current);
        recipesChannelRef.current = null;
      }
      if (savesChannelRef.current) {
        supabase.removeChannel(savesChannelRef.current);
        savesChannelRef.current = null;
      }
    };
  }, [userId, refetchDrafts, fetchSaved]);

  // Combine loading states
  const combinedLoading = isLoading || draftsLoading;

  return {
    savedRecipes,
    draftRecipes,
    isLoading: combinedLoading,
    counts: {
      drafts: counts.drafts,
      saved: 0, // Will be counted from savedRecipes length if needed
      localPending: counts.localPending,
    },
    refetch,
  };
}

