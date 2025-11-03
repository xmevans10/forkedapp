import { useState, useCallback, useEffect } from 'react';
import { getUserRecipes, getSavedRecipes } from '@services/recipes';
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

