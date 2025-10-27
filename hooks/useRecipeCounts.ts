/**
 * Unified Recipe Counts Hook
 * Single source of truth for recipe counting across Profile and Cookbook screens
 * Provides: Total, Published (DB public), Drafts (DB private), Local Pending
 */

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@services/supabase';
import { useRecipeStore } from '@stores/recipeStore';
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
  const [counts, setCounts] = useState<RecipeCounts>({
    total: 0,
    published: 0,
    drafts: 0,
    localPending: 0,
    breakdown: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { savedRecipes } = useRecipeStore();

  const fetchCounts = useCallback(async () => {
    if (!userId) {
      setCounts({ 
        total: 0, 
        published: 0, 
        drafts: 0, 
        localPending: 0, 
        breakdown: 'No user authenticated' 
      });
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      // Fetch DB published count
      const { count: publishedCount, error: pubError } = await supabase
        .from('recipes')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('is_public', true);

      if (pubError) {
        console.error('[RecipeCounts] Published fetch error:', pubError);
        logTelemetry('counts_fetch_error', { type: 'published', error: pubError.message });
        throw pubError;
      }

      // Fetch DB drafts count
      const { count: draftsCount, error: draftError } = await supabase
        .from('recipes')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('is_public', false);

      if (draftError) {
        console.error('[RecipeCounts] Drafts fetch error:', draftError);
        logTelemetry('counts_fetch_error', { type: 'drafts', error: draftError.message });
        throw draftError;
      }

      const published = publishedCount ?? 0;
      const drafts = draftsCount ?? 0;

      // Count local pending (not yet in DB or failed sync)
      const localPendingCount = savedRecipes.filter((r: any) => 
        r.sync_state === 'pending' && !r.db_id
      ).length;

      const total = published + drafts + localPendingCount;
      const breakdown = `Published: ${published}, Drafts: ${drafts}, Local Pending: ${localPendingCount}`;

      setCounts({
        total,
        published,
        drafts,
        localPending: localPendingCount,
        breakdown,
      });

      // console.log(`[RecipeCounts] ${breakdown} | Total: ${total}`);
      
      // Drift detection: Log if counts don't reconcile (allow for race conditions)
      const expectedTotal = published + drafts + localPendingCount;
      if (Math.abs(total - expectedTotal) > 2) {
        logTelemetry('counts_mismatch_detected', {
          user_id: userId,
          published,
          drafts,
          localPending: localPendingCount,
          total,
          expected_total: expectedTotal,
          diff: Math.abs(total - expectedTotal)
        });
        console.warn(`[RecipeCounts] Drift detected: total=${total} vs expected=${expectedTotal}`);
      }
    } catch (error: any) {
      console.error('[RecipeCounts] Error:', error);
      const errorMsg = error?.message || 'Failed to fetch counts';
      setError(errorMsg);
      logTelemetry('counts_fetch_failed', { error: errorMsg });
      
      // Keep previous counts on error instead of zeroing out
      // This prevents UI flashing to zero on transient errors
    } finally {
      setLoading(false);
    }
  }, [userId, savedRecipes]);

  useEffect(() => {
    fetchCounts();
  }, [fetchCounts]);

  return { counts, loading, error, refetch: fetchCounts };
}

