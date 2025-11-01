import { useState, useCallback, useEffect } from 'react';
import { getUserRecipes } from '@services/recipes';
import { useDrafts } from './useDrafts';
import { useRecipeCounts } from './useRecipeCounts';
import type { Recipe } from '@types';

interface UseCookbookDataReturn {
  publishedRecipes: Recipe[];
  draftRecipes: Recipe[];
  isLoading: boolean;
  counts: { drafts: number; published: number; localPending: number };
  refetch: () => Promise<void>;
}

export function useCookbookData(userId?: string): UseCookbookDataReturn {
  const [publishedRecipes, setPublishedRecipes] = useState<Recipe[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Get draft recipes from hook
  const { drafts: draftRecipes, loading: draftsLoading, refetch: refetchDrafts } = useDrafts(userId);

  // Get counts from hook
  const { counts } = useRecipeCounts(userId);

  // Fetch published recipes
  const fetchPublished = useCallback(async () => {
    if (!userId) return;

    setIsLoading(true);
    try {
      const published = await getUserRecipes(userId);
      setPublishedRecipes(published);
    } catch (error) {
      console.error('Error fetching published recipes:', error);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchPublished();
  }, [fetchPublished]);

  const refetch = useCallback(async () => {
    await Promise.all([
      fetchPublished(),
      refetchDrafts(),
    ]);
  }, [fetchPublished, refetchDrafts]);

  // Combine loading states
  const combinedLoading = isLoading || draftsLoading;

  return {
    publishedRecipes,
    draftRecipes,
    isLoading: combinedLoading,
    counts: {
      drafts: counts.drafts,
      published: counts.published,
      localPending: counts.localPending,
    },
    refetch,
  };
}

