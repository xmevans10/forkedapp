import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useRecipeStore } from '@stores';
import { getDraftRecipes } from '@services/recipes';
import { supabase } from '@services/supabase';
import type { Recipe } from '@types';

const DRAFTS_PER_PAGE = 20;

interface UseDraftsDataReturn {
  drafts: Recipe[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadDrafts: (refresh?: boolean) => Promise<void>;
  loadMore: () => Promise<void>;
  refetch: () => Promise<void>;
}

/**
 * Paginated hook to fetch drafts with local pending merge
 * Ensures users see their work immediately even if DB sync is pending
 */
export function useDraftsData(userId: string | undefined): UseDraftsDataReturn {
  const [dbDrafts, setDbDrafts] = useState<Recipe[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [currentOffset, setCurrentOffset] = useState(0);
  
  const { savedRecipes, processSyncQueue } = useRecipeStore();
  
  // Store channel reference for cleanup
  const channelRef = useRef<any>(null);

  const loadDrafts = useCallback(async (refresh = true) => {
    if (!userId) return;
    
    setIsLoading(true);
    if (refresh) {
      setCurrentOffset(0);
      setHasMore(true);
    }
    
    try {
      const drafts = await getDraftRecipes(userId, DRAFTS_PER_PAGE, 0);
      setDbDrafts(drafts);
      setHasMore(drafts.length === DRAFTS_PER_PAGE);
      
      // Trigger sync queue processing when user visits
      await processSyncQueue();
    } catch (error) {
      console.error('[useDraftsData] Error fetching drafts:', error);
      setHasMore(false);
    } finally {
      setIsLoading(false);
    }
  }, [userId, processSyncQueue]);

  const loadMore = useCallback(async () => {
    if (!userId || isLoadingMore || !hasMore) return;
    
    setIsLoadingMore(true);
    const nextOffset = currentOffset + DRAFTS_PER_PAGE;
    
    try {
      const moreDrafts = await getDraftRecipes(userId, DRAFTS_PER_PAGE, nextOffset);
      
      if (moreDrafts.length > 0) {
        setDbDrafts(prev => [...prev, ...moreDrafts]);
        setCurrentOffset(nextOffset);
        setHasMore(moreDrafts.length === DRAFTS_PER_PAGE);
      } else {
        setHasMore(false);
      }
    } catch (error) {
      console.error('[useDraftsData] Error loading more drafts:', error);
      setHasMore(false);
    } finally {
      setIsLoadingMore(false);
    }
  }, [userId, isLoadingMore, hasMore, currentOffset]);

  const refetch = useCallback(async () => {
    await loadDrafts(true);
  }, [loadDrafts]);

  // Initial load
  useEffect(() => {
    loadDrafts(true);
  }, [userId]); // Only depend on userId, not loadDrafts to avoid double fetch

  // Set up real-time subscription for draft changes
  useEffect(() => {
    if (!userId) return;

    try {
      const channel = supabase
        .channel(`user-drafts:${userId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'recipes',
            filter: `user_id=eq.${userId}`,
          },
          async (payload: { eventType: string }) => {
            console.log('[useDraftsData] Recipe change detected:', payload.eventType);
            // Refresh drafts on any change
            await loadDrafts(true);
          }
        )
        .subscribe();

      channelRef.current = channel;
    } catch (error) {
      console.error('[useDraftsData] Error setting up realtime subscription:', error);
    }

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [userId, loadDrafts]);

  // Merge DB drafts with local pending
  const merged = useMemo(() => {
    const localPending = savedRecipes.filter((r: any) => 
      r.sync_state === 'pending' && !r.db_id
    );
    
    const syncedLocalIds = savedRecipes
      .filter((r: any) => r.db_id)
      .map((r: any) => r.db_id);
    
    // Remove local items that are now in DB
    const uniquePending = localPending.filter(
      (r: any) => !syncedLocalIds.includes(r.db_id)
    );
    
    // Prepend local pending to DB drafts (they're newest)
    return [
      ...uniquePending.map(convertLocalToRecipe),
      ...dbDrafts,
    ];
  }, [dbDrafts, savedRecipes]);

  return {
    drafts: merged,
    isLoading,
    isLoadingMore,
    hasMore,
    loadDrafts,
    loadMore,
    refetch,
  };
}

/**
 * Convert local GeneratedRecipe to Recipe format for UI consistency
 */
function convertLocalToRecipe(local: any): Recipe {
  return {
    id: local.temp_id || `local_${Date.now()}`,
    user_id: local.user_id || '',
    title: local.title,
    prompt: local.prompt || local.title || '',
    description: local.description || null,
    caption: local.caption || null,
    image_url: local.imageUrl || local.image_url || null,
    ingredients: local.ingredients?.map((i: any) => ({
      name: i.item || i.name,
      amount: i.amount,
      unit: i.unit,
    })) || [],
    steps: local.steps?.map((s: string | any, idx: number) => {
      if (typeof s === 'string') {
        return {
          step: idx + 1,
          instruction: s,
          duration: undefined,
        };
      }
      return s;
    }) || [],
    style: local.style || null,
    dietary_tags: local.dietaryTags || local.dietary_tags || [],
    difficulty: local.difficulty || 'medium',
    prep_time: local.prepTime || local.prep_time || null,
    cook_time: local.cookTime || local.cook_time || null,
    servings: local.servings || null,
    meal_type: local.mealType || local.meal_type || null,
    spice_level: local.spiceLevel || local.spice_level || null,
    course_type: local.courseType || local.course_type || null,
    custom_tags: local.customTags || local.custom_tags || [],
    is_public: false,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

