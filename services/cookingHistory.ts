/**
 * Cooking History Service
 * Handles fetching historical cooking completion data from Supabase
 */

import { supabase } from '@services/supabase';
import type { CompletionHistoryItem } from '@stores/recipe/slices/cookingModeSlice';
import { filterValidCompletionHistoryItems } from '@stores/recipe/utils/completionHistory';

/**
 * Fetches remote cooking completion history for a user
 * @param userId - The user's ID
 * @param limit - Maximum number of records to fetch (default: 1000)
 * @param offset - Number of records to skip (default: 0)
 * @returns Array of CompletionHistoryItem objects
 *
 * @note For pagination, consumers should infer `hasMoreRemote` by checking if
 * the returned array length equals the requested limit. If `items.length === limit`,
 * there may be more data available. If `items.length < limit`, this indicates
 * the end of available data.
 */
export async function fetchRemoteCompletionHistory(
  userId: string,
  limit: number = 1000,
  offset: number = 0
): Promise<CompletionHistoryItem[]> {
  try {
    if (!userId) {
      throw new Error('User ID is required for fetching completion history');
    }

    const { data, error } = await supabase
      .from('recipe_completion_events')
      .select('recipe_id, completed_at, duration_ms, history_id')
      .eq('user_id', userId)
      .order('completed_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('[CookingHistory] Supabase query error:', error);
      throw error;
    }

    if (!data) {
      return [];
    }

    // Deduplicate by history_id to prevent duplicate rows from database
    // Use Map to keep the first occurrence of each history_id
    const deduplicatedData = Array.from(
      new Map(data.map(row => [row.history_id, row])).values()
    );

    // Transform Supabase rows to CompletionHistoryItem format
    const transformedData: CompletionHistoryItem[] = deduplicatedData.map(row => ({
      historyId: row.history_id,
      recipeId: row.recipe_id,
      completedAt: new Date(row.completed_at).getTime(),
      durationMs: typeof row.duration_ms === 'number' && Number.isFinite(row.duration_ms) ? row.duration_ms : 0,
      source: 'synced',
      supabaseSyncState: 'synced',
    }));

    return filterValidCompletionHistoryItems(transformedData, {
      logDroppedItems: true,
      context: 'remote fetch',
    });
  } catch (error) {
    console.error('[CookingHistory] Failed to fetch remote completion history:', error);
    throw error;
  }
}
