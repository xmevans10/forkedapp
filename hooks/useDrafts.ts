import { useState, useEffect, useMemo, useCallback } from 'react';
import { useRecipeStore } from '@stores';
import { getDraftRecipes } from '@services/recipes';
import type { Recipe } from '@types';

/**
 * Hook to merge DB drafts with local pending drafts
 * Ensures users see their work immediately even if DB sync is pending
 */
export function useDrafts(userId: string | undefined) {
  const [dbDrafts, setDbDrafts] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(false);
  const { savedRecipes, processSyncQueue } = useRecipeStore();
  
  const fetchDrafts = useCallback(async () => {
    if (!userId) return;
    
    setLoading(true);
    try {
      const drafts = await getDraftRecipes(userId);
      setDbDrafts(drafts);
      
      // Trigger sync queue processing when user visits
      await processSyncQueue();
    } catch (error) {
      console.error('[useDrafts] Error fetching drafts:', error);
    } finally {
      setLoading(false);
    }
  }, [userId, processSyncQueue]);
  
  useEffect(() => {
    fetchDrafts();
  }, [fetchDrafts]);
  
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
    
    return [
      ...dbDrafts,
      ...uniquePending.map(convertLocalToRecipe), // transform for UI
    ];
  }, [dbDrafts, savedRecipes]);
  
  return { drafts: merged, loading, refetch: fetchDrafts };
}

/**
 * Convert local GeneratedRecipe to Recipe format for UI consistency
 */
function convertLocalToRecipe(local: any): Recipe {
  return {
    id: local.temp_id || `local_${Date.now()}`, // Use temp_id as fallback ID
    user_id: local.user_id || '',
    title: local.title,
    prompt: local.prompt || local.title || '',
    description: local.description || null,
    caption: local.caption || null,
    image_url: local.imageUrl || local.image_url || null,
    ingredients: local.ingredients.map((i: any) => ({
      name: i.item || i.name,
      amount: i.amount,
      unit: i.unit,
    })),
    steps: local.steps.map((s: string | any, idx: number) => {
      if (typeof s === 'string') {
        return {
          step: idx + 1,
          instruction: s,
          duration: undefined,
        };
      }
      return s; // already in correct format
    }),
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
