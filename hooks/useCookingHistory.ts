import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useRecipeStore } from '@stores';
import { useAuthStore } from '@stores/authStore';
import { cookingHistorySelectors } from '@stores/selectors/cookingModeSelectors';
import { getRecipeById } from '@services/recipes/crud';
import { fetchRemoteCompletionHistory } from '@services/cookingHistory';
import { getUserRecipeReviews } from '@services/reviewService';
import type { CompletionHistoryItem } from '@stores/recipe/slices/cookingModeSlice';
import type { Review } from '../types/database';

const REMOTE_PAGE_SIZE = 100;

export type FilterOption = 'all' | '7' | '30' | '90';

export interface RecipeInfo {
  id: string;
  title: string;
  isLoading: boolean;
  review?: Review | null;
}

export interface GroupedHistorySection {
  dateKey: string;
  items: CompletionHistoryItem[];
}

export interface UseCookingHistoryReturn {
  groupedHistory: Map<string, CompletionHistoryItem[]>;
  groupedHistoryArray: GroupedHistorySection[];
  recipeInfo: Map<string, RecipeInfo>;
  isLoading: boolean;
  isLoadingRemote: boolean;
  filter: FilterOption;
  setFilter: (filter: FilterOption) => void;
  clearHistory: () => void;
  hasHistory: boolean;
  hasMoreRemote: boolean;
  loadMoreRemoteHistory: () => Promise<void>;
  remoteError: string | null;
  retryRemoteSync: () => Promise<void>;
}

/**
 * Hook for managing cooking history with recipe name fetching and filtering
 */
export function useCookingHistory(): UseCookingHistoryReturn {
  const { completionHistory, clearLocalHistory, mergeRemoteCompletionHistory } = useRecipeStore();
  const { user } = useAuthStore();
  const [filter, setFilter] = useState<FilterOption>('all');
  const [recipeInfo, setRecipeInfo] = useState<Map<string, RecipeInfo>>(new Map());
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingRemote, setIsLoadingRemote] = useState(false);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [hasMoreRemote, setHasMoreRemote] = useState(true);
  const remoteOffsetRef = useRef(0);
  const remoteFetchInProgressRef = useRef(false);
  const lastSyncedUserIdRef = useRef<string | null>(null);
  const hasMoreRemoteRef = useRef(true);

  const setHasMoreRemoteState = useCallback((value: boolean) => {
    hasMoreRemoteRef.current = value;
    setHasMoreRemote(value);
  }, []);

  const resetRemoteSyncState = useCallback(() => {
    remoteOffsetRef.current = 0;
    setHasMoreRemoteState(true);
    setRemoteError(null);
  }, [setHasMoreRemoteState]);

  const fetchRemoteHistory = useCallback(
    async ({ reset = false }: { reset?: boolean } = {}) => {
      const userId = user?.id;
      if (!userId) {
        console.log('[useCookingHistory] Skipping remote fetch: user not authenticated');
        return;
      }

      if (remoteFetchInProgressRef.current) {
        console.log('[useCookingHistory] Skipping remote fetch: already in progress');
        return;
      }

      if (!hasMoreRemoteRef.current && !reset) {
        console.log('[useCookingHistory] Skipping remote fetch: no additional remote items');
        return;
      }

      if (reset) {
        resetRemoteSyncState();
      }

      remoteFetchInProgressRef.current = true;
      setIsLoadingRemote(true);
      setRemoteError(null);

      const offset = remoteOffsetRef.current;

      try {
        const remoteItems = await fetchRemoteCompletionHistory(userId, REMOTE_PAGE_SIZE, offset);
        
        if (reset) {
          // When reset=true, replace local history entirely with remote (even if empty)
          mergeRemoteCompletionHistory(remoteItems, true);
        } else if (remoteItems.length > 0) {
          // Normal merge: add remote items to local
          mergeRemoteCompletionHistory(remoteItems, false);
        }

        const fetchedCount = remoteItems.length;
        remoteOffsetRef.current = offset + fetchedCount;
        setHasMoreRemoteState(fetchedCount === REMOTE_PAGE_SIZE);
      } catch (error) {
        console.error('[useCookingHistory] Failed to fetch remote history:', error);
        setRemoteError(error instanceof Error ? error.message : 'Failed to sync remote history');
      } finally {
        remoteFetchInProgressRef.current = false;
        setIsLoadingRemote(false);
      }
    },
    [user?.id, mergeRemoteCompletionHistory, resetRemoteSyncState, setHasMoreRemoteState]
  );

  const loadMoreRemoteHistory = useCallback(async () => {
    await fetchRemoteHistory();
  }, [fetchRemoteHistory]);

  const retryRemoteSync = useCallback(async () => {
    await fetchRemoteHistory({ reset: false });
  }, [fetchRemoteHistory]);

  // Get filtered and grouped history
  const groupedHistory = useMemo(() => {
    const days = filter === 'all' ? null : parseInt(filter);
    const grouped = cookingHistorySelectors.getGroupedHistoryByDay({ completionHistory } as any, days);
    
    // Defensive deduplication: ensure no duplicates within each group
    const deduplicatedGroups = new Map<string, CompletionHistoryItem[]>();
    grouped.forEach((items, dateKey) => {
      // Deduplicate items within each group by historyId
      const deduplicatedItems = Array.from(
        new Map(items.map(item => [item.historyId, item])).values()
      );
      deduplicatedGroups.set(dateKey, deduplicatedItems);
    });
    
    return deduplicatedGroups;
  }, [completionHistory, filter]);

  const groupedHistoryArray = useMemo<GroupedHistorySection[]>(() => {
    return Array.from(groupedHistory.entries()).map(([dateKey, items]) => ({
      dateKey,
      items,
    }));
  }, [groupedHistory]);

  // Get unique recipe IDs from current grouped history
  const recipeIds = useMemo(() => {
    const ids = new Set<string>();
    groupedHistory.forEach(items => {
      items.forEach(item => ids.add(item.recipeId));
    });
    return Array.from(ids);
  }, [groupedHistory]);

  // Fetch remote history when user changes
  useEffect(() => {
    if (!user?.id) {
      lastSyncedUserIdRef.current = null;
      resetRemoteSyncState();
      setIsLoadingRemote(false);
      return;
    }

    if (lastSyncedUserIdRef.current === user.id) {
      return;
    }

    lastSyncedUserIdRef.current = user.id;
    fetchRemoteHistory({ reset: true });
  }, [user?.id, fetchRemoteHistory, resetRemoteSyncState]);

  // Fetch recipe info for missing recipe IDs
  useEffect(() => {
    const fetchMissingRecipes = async () => {
      const missingIds = recipeIds.filter(id => !recipeInfo.has(id));

      if (missingIds.length === 0) return;

      setIsLoading(true);

      try {
        // Fetch recipe titles
        const fetchPromises = missingIds.map(async (recipeId) => {
          try {
            const recipe = await getRecipeById(recipeId);
            return {
              id: recipeId,
              title: recipe?.title || 'Unknown Recipe',
              isLoading: false,
            };
          } catch (error) {
            console.error(`Failed to fetch recipe ${recipeId}:`, error);
            return {
              id: recipeId,
              title: 'Unknown Recipe',
              isLoading: false,
            };
          }
        });

        const results = await Promise.all(fetchPromises);

        // Fetch user reviews for these recipes
        const { data: reviewsMap, error: reviewError } = await getUserRecipeReviews(missingIds);
        if (reviewError) {
          console.error('Failed to fetch user reviews:', reviewError);
        }

        setRecipeInfo(prev => {
          const next = new Map(prev);
          results.forEach(info => {
            const review = reviewsMap?.get(info.id) || null;
            next.set(info.id, { ...info, review });
          });
          return next;
        });
      } catch (error) {
        console.error('Failed to fetch recipe info:', error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchMissingRecipes();
  }, [recipeIds]); // eslint-disable-line react-hooks/exhaustive-deps


  // Clear history handler
  const clearHistory = useCallback(() => {
    clearLocalHistory();
    // Clear cached recipe info for removed recipes
    setRecipeInfo(new Map());
  }, [clearLocalHistory]);

  const hasHistory = (completionHistory?.length || 0) > 0;

  return {
    groupedHistory,
    groupedHistoryArray,
    recipeInfo,
    isLoading,
    isLoadingRemote,
    filter,
    setFilter,
    clearHistory,
    hasHistory,
    hasMoreRemote,
    loadMoreRemoteHistory,
    remoteError,
    retryRemoteSync,
  };
}
