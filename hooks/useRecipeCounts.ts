/**
 * Unified Recipe Counts Hook
 * Single source of truth for recipe counting across Profile and Cookbook screens
 * Provides: Total, Published (DB public), Drafts (DB private), Local Pending
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRecipeStore } from '@stores';
import { getDraftRecipes, getUserRecipes } from '@services/recipes';
import { logTelemetry } from '@utils/telemetry';

export interface RecipeCounts {
  total: number;
  published: number;    // DB where is_public=true
  drafts: number;       // DB where is_public=false
  localPending: number; // Local not yet synced to DB
  breakdown: string;    // Diagnostic breakdown string
}

export function useRecipeCounts(userId: string | undefined): {
  counts: RecipeCounts;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
} {
  const initialCounts: RecipeCounts = {
    total: 0,
    published: 0,
    drafts: 0,
    localPending: 0,
    breakdown: '',
  };

  const [counts, setCounts] = useState<RecipeCounts>({
    ...initialCounts,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { savedRecipes = [] } = useRecipeStore();
  const countsRef = useRef<RecipeCounts>(counts);

  const applyCounts = (next: RecipeCounts) => {
    countsRef.current = next;
    setCounts(next);
  };

  const fetchCounts = useCallback(async () => {
    if (!userId) {
      applyCounts({
        ...initialCounts,
        breakdown: 'No user authenticated',
      });
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [draftRecipes, publishedRecipes] = await Promise.all([
        getDraftRecipes(userId),
        getUserRecipes(userId),
      ]);

      const draftsCount = draftRecipes?.length ?? 0;
      const publishedCount = publishedRecipes?.length ?? 0;

      const localPendingCount = savedRecipes.filter((r: any) =>
        r.sync_state === 'pending' && !r.db_id
      ).length;

      const total = draftsCount + publishedCount + localPendingCount;
      const breakdown = `Published: ${publishedCount}, Drafts: ${draftsCount}, Local Pending: ${localPendingCount}`;

      applyCounts({
        total,
        published: publishedCount,
        drafts: draftsCount,
        localPending: localPendingCount,
        breakdown,
      });

      const expectedTotal = draftsCount + publishedCount + localPendingCount;
      if (Math.abs(total - expectedTotal) > 2) {
        logTelemetry('counts_mismatch_detected', {
          user_id: userId,
          published: publishedCount,
          drafts: draftsCount,
          localPending: localPendingCount,
          total,
          expected_total: expectedTotal,
          diff: Math.abs(total - expectedTotal),
        });
        console.warn(`[RecipeCounts] Drift detected: total=${total} vs expected=${expectedTotal}`);
      }
    } catch (err: any) {
      console.error('[RecipeCounts] Error:', err);
      const errorMsg = err?.message || 'Failed to fetch counts';
      setError(errorMsg);
      logTelemetry('counts_fetch_failed', { error: errorMsg });
      // keep previous counts on error to avoid regressions in UI/tests
      setCounts(countsRef.current);
    } finally {
      setLoading(false);
    }
  }, [userId, savedRecipes]);

  useEffect(() => {
    fetchCounts();
  }, [fetchCounts]);

  return { counts, loading, error, refetch: fetchCounts };
}
