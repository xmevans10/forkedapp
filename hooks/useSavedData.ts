import { useState, useCallback, useEffect, useRef } from 'react';
import { getSavedRecipes } from '@services/recipes';
import { supabase } from '@services/supabase';
import type { Recipe } from '@types';

const SAVED_PER_PAGE = 20;

interface UseSavedDataReturn {
  savedRecipes: Recipe[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadSaved: (refresh?: boolean) => Promise<void>;
  loadMore: () => Promise<void>;
  refetch: () => Promise<void>;
}

/**
 * Paginated hook to fetch saved recipes
 */
export function useSavedData(userId: string | undefined): UseSavedDataReturn {
  const [savedRecipes, setSavedRecipes] = useState<Recipe[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [currentOffset, setCurrentOffset] = useState(0);

  // Store channel reference for cleanup
  const channelRef = useRef<any>(null);

  const loadSaved = useCallback(async (refresh = true) => {
    if (!userId) return;

    setIsLoading(true);
    if (refresh) {
      setCurrentOffset(0);
      setHasMore(true);
    }

    try {
      const saved = await getSavedRecipes(userId, SAVED_PER_PAGE, 0);
      setSavedRecipes(saved);
      setHasMore(saved.length === SAVED_PER_PAGE);
    } catch (error) {
      console.error('[useSavedData] Error fetching saved recipes:', error);
      setHasMore(false);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  const loadMore = useCallback(async () => {
    if (!userId || isLoadingMore || !hasMore) return;

    setIsLoadingMore(true);
    const nextOffset = currentOffset + SAVED_PER_PAGE;

    try {
      const moreSaved = await getSavedRecipes(userId, SAVED_PER_PAGE, nextOffset);

      if (moreSaved.length > 0) {
        setSavedRecipes(prev => [...prev, ...moreSaved]);
        setCurrentOffset(nextOffset);
        setHasMore(moreSaved.length === SAVED_PER_PAGE);
      } else {
        setHasMore(false);
      }
    } catch (error) {
      console.error('[useSavedData] Error loading more saved recipes:', error);
      setHasMore(false);
    } finally {
      setIsLoadingMore(false);
    }
  }, [userId, isLoadingMore, hasMore, currentOffset]);

  const refetch = useCallback(async () => {
    await loadSaved(true);
  }, [loadSaved]);

  // Initial load
  useEffect(() => {
    loadSaved(true);
  }, [userId]); // Only depend on userId to avoid double fetch

  // Set up real-time subscription for saves changes
  useEffect(() => {
    if (!userId) return;

    try {
      const channel = supabase
        .channel(`user-saves:${userId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'saves',
            filter: `user_id=eq.${userId}`,
          },
          async (payload: { eventType: string }) => {
            console.log('[useSavedData] Saves change detected:', payload.eventType);
            // Refresh saved recipes on any change
            await loadSaved(true);
          }
        )
        .subscribe();

      channelRef.current = channel;
    } catch (error) {
      console.error('[useSavedData] Error setting up realtime subscription:', error);
    }

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [userId, loadSaved]);

  return {
    savedRecipes,
    isLoading,
    isLoadingMore,
    hasMore,
    loadSaved,
    loadMore,
    refetch,
  };
}

