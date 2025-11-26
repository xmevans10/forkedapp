/**
 * Sync Slice for Recipe Store
 * Handles database sync queue, retry logic, and recipe migration
 */

import type { GeneratedRecipe } from '@services/recipeGeneration';
import { insertDraftRecipe } from '@services/recipes';
import { useAuthStore } from '@stores/authStore';
import { convertToRecipeInsert } from '@utils/recipe';
import { logTelemetry } from '@utils/telemetry';
import { validateRecipe } from '@utils';

interface PendingSyncItem {
  temp_id: string;
  recipe: GeneratedRecipe;
  user_id: string;
  retry_count: number;
  next_retry_at: number;
}

interface QuarantinedRecipe {
  recipe: any;
  errors: string[];
  timestamp: number;
  temp_id?: string;
}

interface SyncState {
  syncQueue: PendingSyncItem[];
  quarantinedRecipes: QuarantinedRecipe[];
}

interface SyncActions {
  saveDraftToDb: (recipe: GeneratedRecipe, tempId: string) => Promise<string | null>;
  markDraftSynced: (tempId: string, dbId: string) => void;
  enqueueSyncRetry: (item: PendingSyncItem) => void;
  processSyncQueue: () => Promise<void>;
  clearFailedSyncQueue: () => void;
  migrateLocalToDb: () => Promise<{ migrated: number; failed: number }>;
}

export type SyncSlice = SyncState & SyncActions;

export function createSyncSlice(
  set: any,
  get: any
): SyncSlice {
  return {
    // State
    syncQueue: [],
    quarantinedRecipes: [],

    // Actions
    saveDraftToDb: async (recipe: GeneratedRecipe, tempId: string) => {
      const user = useAuthStore.getState().user;
      if (!user) {
        console.error('[Sync] Cannot save draft: user not authenticated');
        return null;
      }

      try {
        const recipeInsert = convertToRecipeInsert(recipe, user.id);
        // Pass client_temp_id for idempotent upserts
        const dbRecipe = await insertDraftRecipe(user.id, recipeInsert, tempId);

        if (dbRecipe?.id) {
          // Track success telemetry
          logTelemetry('recipe_draft_inserted', { id: dbRecipe.id, temp_id: tempId });
          return dbRecipe.id;
        }
        return null;
      } catch (error) {
        console.error('[Telemetry] recipe_draft_sync_failed', { error, temp_id: tempId });
        logTelemetry('recipe_draft_sync_failed', {
          error: error instanceof Error ? error.message : String(error),
          temp_id: tempId,
        });
        return null;
      }
    },

    markDraftSynced: (tempId: string, dbId: string) => {
      const { savedRecipes } = get();
      const updated = savedRecipes.map(
        (r: GeneratedRecipe & { temp_id?: string; sync_state?: string; db_id?: string }) =>
          r.temp_id === tempId
            ? { ...r, db_id: dbId, sync_state: 'synced' as const }
            : r
      );
      set({ savedRecipes: updated });
    },

    enqueueSyncRetry: (item: PendingSyncItem) => {
      const { syncQueue } = get();
      // Dedupe: only add if not already in queue
      if (!syncQueue.some((i: PendingSyncItem) => i.temp_id === item.temp_id)) {
        set({ syncQueue: [...syncQueue, item] });
      }
    },

    processSyncQueue: async () => {
      const { syncQueue } = get();
      const now = Date.now();

      for (const item of syncQueue) {
        if (item.next_retry_at > now) continue; // not ready yet
        if (item.retry_count >= 5) {
          continue;
        }

        const dbId = await get().saveDraftToDb(item.recipe, item.temp_id);
        if (dbId) {
          // Success - remove from queue
          get().markDraftSynced(item.temp_id, dbId);
          set({
            syncQueue: syncQueue.filter((i: PendingSyncItem) => i.temp_id !== item.temp_id),
          });
        } else {
          // Failed - update retry schedule
          const backoff = Math.pow(2, item.retry_count) * 1000; // 1s, 2s, 4s, 8s, 16s
          const updated = syncQueue.map((i: PendingSyncItem) =>
            i.temp_id === item.temp_id
              ? { ...i, retry_count: i.retry_count + 1, next_retry_at: now + backoff }
              : i
          );
          set({ syncQueue: updated });
        }
      }
    },

    clearFailedSyncQueue: () => {
      const { syncQueue } = get();
      logTelemetry('sync_queue_cleared', { count: syncQueue.length });
      set({ syncQueue: [] });
    },

    migrateLocalToDb: async () => {
      const { savedRecipes, saveDraftToDb, markDraftSynced, quarantinedRecipes } = get();
      const user = useAuthStore.getState().user;

      if (!user) {
        return { migrated: 0, failed: 0 };
      }

      // Filter unmigrated recipes (no db_id and either no sync_state or pending)
      const unmigrated = savedRecipes.filter(
        (r: any) => !r.db_id && (!r.sync_state || r.sync_state === 'pending')
      );

      if (unmigrated.length === 0) {
        return { migrated: 0, failed: 0 };
      }

      logTelemetry('migration_started', { total: unmigrated.length, user_id: user.id });

      let migrated = 0;
      let failed = 0;
      let sanitized = 0;

      for (const recipe of unmigrated) {
        const tempId =
          recipe.temp_id || `migration_${user.id}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

        try {
          // Debug: log original prompt state
          logTelemetry('migration_recipe_prompt_debug', {
            title: recipe.title,
            has_prompt: !!recipe.prompt,
            prompt_length: recipe.prompt?.length || 0,
          });

          // Check if sanitization was needed
          const originalIngredients = recipe.ingredients;
          const originalSteps = recipe.steps;

          // Validate (includes sanitization)
          const validation = validateRecipe(recipe);

          if (!validation.valid || !validation.recipe) {
            failed++;
            // Quarantine invalid recipe
            set({
              quarantinedRecipes: [
                ...quarantinedRecipes,
                {
                  recipe,
                  errors: validation.errors,
                  timestamp: Date.now(),
                  temp_id: tempId,
                },
              ],
            });
            logTelemetry('migration_recipe_failed_validation', {
              errors: validation.errors,
              temp_id: tempId,
            });
            continue;
          }

          const sanitizedRecipe = validation.recipe;

          // Debug: log sanitized prompt
          logTelemetry('migration_recipe_post_sanitize', {
            title: sanitizedRecipe.title,
            has_prompt: !!sanitizedRecipe.prompt,
            prompt_length: sanitizedRecipe.prompt?.length || 0,
          });

          // Check if sanitization occurred
          if (
            JSON.stringify(originalIngredients) !== JSON.stringify(sanitizedRecipe.ingredients) ||
            JSON.stringify(originalSteps) !== JSON.stringify(sanitizedRecipe.steps)
          ) {
            sanitized++;
            logTelemetry('migration_recipe_sanitized', {
              temp_id: tempId,
              title: sanitizedRecipe.title,
            });
          }

          // Attempt migration
          const dbId = await saveDraftToDb(sanitizedRecipe as GeneratedRecipe, tempId);

          if (dbId) {
            migrated++;
            markDraftSynced(tempId, dbId);
            logTelemetry('migration_recipe_succeeded', {
              db_id: dbId,
              temp_id: tempId,
              was_sanitized: sanitized > 0,
            });
          } else {
            failed++;
            logTelemetry('migration_recipe_sync_failed', { temp_id: tempId });
          }
        } catch (error) {
          failed++;
          console.error(`[Migration] Failed to migrate recipe ${tempId}:`, error);
          logTelemetry('migration_recipe_error', {
            error: error instanceof Error ? error.message : String(error),
            temp_id: tempId,
          });
        }
      }

      logTelemetry('migration_completed', {
        migrated,
        failed,
        sanitized,
        user_id: user.id,
      });

      return { migrated, failed };
    },
  };
}
