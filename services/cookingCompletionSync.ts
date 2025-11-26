/**
 * Cooking Completion Sync Service
 * Handles syncing cooking completion events to Supabase with retry logic
 */

import { log } from '@lib/logger';
import { supabase } from '@services/supabase';
import { useAuthStore } from '@stores/authStore';
import type { CompletionHistoryItem, CookingModeSlice, CookingModeState } from '@stores/recipe/slices/cookingModeSlice';
import { isValidUUID } from '@utils';

/**
 * Sync a completion event to Supabase
 */
async function syncCompletionToSupabase(
  item: CompletionHistoryItem,
  userId: string,
  recipeId: string
): Promise<boolean> {
  try {
    if (!userId) {
      throw new Error('User ID is required for sync');
    }

    const { error } = await supabase
      .from('recipe_completion_events')
      .upsert({
        user_id: userId,
        recipe_id: recipeId,
        completed_at: new Date(item.completedAt).toISOString(),
        duration_ms: item.durationMs,
        source: item.source,
        history_id: item.historyId,
      }, {
        onConflict: 'user_id,recipe_id,completed_at',
      });

    if (error) {
      // Supabase errors are objects with message property
      const errorMessage = error.message || (typeof error === 'string' ? error : JSON.stringify(error));
      throw new Error(errorMessage);
    }

    return true;
  } catch (error) {
    const errorMessage = error instanceof Error 
      ? error.message 
      : (typeof error === 'string' ? error : String(error));
    
    log.error('[CookingCompletionSync] Sync failed', {
      historyId: item.historyId,
      recipeId,
      retryCount: item.retryCount || 0,
      error: errorMessage,
    });
    return false;
  }
}

/**
 * Calculate exponential backoff delay in milliseconds
 */
function calculateBackoffDelay(retryCount: number): number {
  return Math.pow(2, retryCount) * 1000; // 1s, 2s, 4s, 8s, 16s
}

/**
 * Process the completion sync queue with retry logic
 */
export async function processCompletionSyncQueue(helpers: {
  get: () => CookingModeSlice;
  set: (state: Partial<CookingModeState>) => void;
  recordCompletionSyncResult: (historyId: string, status: CompletionHistoryItem['supabaseSyncState']) => void;
}): Promise<void> {
  const { get, set, recordCompletionSyncResult } = helpers;
  const state = get();

  // Filter pending items
  const pendingItems = state.completionHistory.filter(
    item => item.supabaseSyncState === 'pending'
  );

  if (pendingItems.length === 0) {
    return;
  }

  // Get user ID from auth store
  const userId = useAuthStore.getState().user?.id;

  if (!userId) {
    log.error('[CookingCompletionSync] Cannot sync: user not authenticated');
    return;
  }

  for (const item of pendingItems) {
    // Re-read state to get latest retryCount (may have been updated by recordCompletionSyncResult)
    const currentState = get();
    const currentItem = currentState.completionHistory.find(h => h.historyId === item.historyId);
    if (!currentItem || currentItem.supabaseSyncState !== 'pending') {
      // Item was already processed or state changed, skip
      continue;
    }

    const currentRetryCount = currentItem.retryCount || 0;

    const recipeIdForSync = currentItem.recipeDbId ?? (isValidUUID(currentItem.recipeId) ? currentItem.recipeId : null);

    if (!recipeIdForSync) {
      log.info('[CookingCompletionSync] Skipping sync for local-only recipe', {
        historyId: item.historyId,
        recipeId: currentItem.recipeId,
      });
      recordCompletionSyncResult(item.historyId, 'synced');
      continue;
    }

    // Mark as syncing
    recordCompletionSyncResult(item.historyId, 'syncing');

    // Attempt sync
    const success = await syncCompletionToSupabase(item, userId, recipeIdForSync);

    if (success) {
      // Success - mark as synced
      recordCompletionSyncResult(item.historyId, 'synced');
    } else {
      // Failure - handle retry logic
      if (currentRetryCount < 2) {
        // Re-read fresh state before updating retryCount to avoid overwriting sync state changes
        const freshState = get();
        const updatedHistory = freshState.completionHistory.map(h =>
          h.historyId === item.historyId
            ? { ...h, retryCount: currentRetryCount + 1 }
            : h
        );
        set({ completionHistory: updatedHistory });

        // Calculate backoff delay and schedule retry
        const delay = calculateBackoffDelay(currentRetryCount);
        setTimeout(() => {
          // After delay, mark back to pending for next processing
          const currentState = get();
          const stillPending = currentState.completionHistory.find(
            h => h.historyId === item.historyId && h.supabaseSyncState === 'pending'
          );
          if (stillPending) {
            // Item is still pending, process it again
            processCompletionSyncQueue(helpers);
          }
        }, delay);
      } else {
        // Max retries exceeded - mark as failed
        recordCompletionSyncResult(item.historyId, 'failed');
      }
    }
  }
}
