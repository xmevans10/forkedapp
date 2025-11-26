/**
 * Cooking Mode Slice for Recipe Store
 * Handles cooking session state, timers, checklists, and completion tracking
 */

import { processCompletionSyncQueue } from '@services/cookingCompletionSync';
import { scheduleTimerNotification, cancelTimerNotification } from '@services/timerNotifications';
import { filterValidCompletionHistoryItems } from '../utils/completionHistory';
import { isValidUUID } from '@utils';

export interface TimerState {
  id: string; // follows pattern: timer_${stepId}
  stepId: string; // REQUIRED: associates timer with step (SCHEMA CHANGE)
  label: string;
  targetAt: number | null; // epoch ms when timer ends
  remainingMs: number;
  initialDurationMs: number; // REQUIRED: for reset functionality (SCHEMA CHANGE)
  lastTickedAt: number; // to recover while app was backgrounded
  status: 'idle' | 'running' | 'paused' | 'completed';
  notificationId?: string; // Expo notification identifier
}

export interface CookingStep {
  id: string;
  text: string;
  durationMs?: number;
  status: 'pending' | 'in_progress' | 'done' | 'skipped';
  notes?: string;
}

export interface CompletionHistoryItem {
  historyId: string;
  recipeId: string;
  recipeDbId?: string | null;
  recipeName?: string | null;
  completedAt: number;
  durationMs: number;
  source: 'local' | 'synced';
  supabaseSyncState: 'pending' | 'syncing' | 'synced' | 'failed';
  retryCount?: number;
}

export interface CookingModeState {
  // Session metadata
  sessionId: string | null;
  recipeId: string | null;
  recipeDbId: string | null;
  recipeName: string | null;
  servings: number;
  startedAt: number | null;
  lastPersistedAt: number | null;

  // Step tracking
  stepIndex: number;
  steps: CookingStep[];

  // Checklists
  ingredientChecklist: Record<string, boolean>;
  utensilChecklist: Record<string, boolean>;

  // Timers
  timers: Record<string, TimerState>;

  // Session status
  sessionStatus: 'idle' | 'active' | 'completed' | 'abandoned';

  // Completion history and metrics
  completionHistory: CompletionHistoryItem[];
}

export interface CookingModeActions {
  // Session management
  startCooking: (params: {
    recipeId: string;
    recipeName: string;
    steps: CookingStep[];
    servings: number;
    checklists?: { ingredients: string[]; utensils: string[] };
    dbRecipeId?: string | null;
  }) => void;

  // Step navigation
  advanceStep: () => void;
  goToStep: (index: number) => void;

  // Step management
  updateStepStatus: (stepId: string, status: CookingStep['status']) => void;
  addStepNote: (stepId: string, notes: string) => void;
  completeCurrentStep: () => void;
  undoStep: () => void;

  // Checklists
  toggleChecklist: (type: 'ingredient' | 'utensil', itemId: string, value?: boolean) => void;

  // Timer management
  startTimer: (timerId: string, stepId: string, label: string, durationMs: number) => void;
  pauseTimer: (timerId: string) => void;
  resumeTimer: (timerId: string) => void;
  completeTimer: (timerId: string) => void;
  resetTimer: (timerId: string) => void;

  // Session completion
  markSessionCompleted: (params: { completionNote?: string }) => void;

  // Resume and persistence
  resumeSessionFromStorage: () => void;
  recordCompletionSyncResult: (historyId: string, status: CompletionHistoryItem['supabaseSyncState']) => void;
  selectHasActiveCookingSession: () => boolean;
  getTimersForStep: (stepId: string) => TimerState[];
  getTimerRemainingMs: (timerId: string) => number;

  // Sync queue management
  queueCompletionSync: () => void;
  flushCompletionSyncQueue: () => Promise<void>;

  // History management
  clearLocalHistory: () => void;
  clearAllHistory: () => void;
  mergeRemoteCompletionHistory: (remoteItems: CompletionHistoryItem[], clearLocal?: boolean) => void;

  // Cleanup
  resetSession: () => void;
}

export type CookingModeSlice = CookingModeState & CookingModeActions;

// Schema version for future migrations
export const COOKING_MODE_SCHEMA_VERSION = 1;

export function createCookingModeSlice(
  set: any,
  get: any
): CookingModeSlice {
  return {
    // State
    sessionId: null,
    recipeId: null,
    recipeDbId: null,
    recipeName: null,
    servings: 1,
    startedAt: null,
    lastPersistedAt: null,
    stepIndex: 0,
    steps: [],
    ingredientChecklist: {},
    utensilChecklist: {},
    timers: {},
    sessionStatus: 'idle',
    completionHistory: [],

    // Actions
    startCooking: ({ recipeId, recipeName, steps, servings, checklists, dbRecipeId }) => {
      const now = Date.now();
      const resolvedDbId = dbRecipeId ?? (isValidUUID(recipeId) ? recipeId : null);
      set({
        // Session metadata
        sessionId: `session_${now}`,
        recipeId,
        recipeDbId: resolvedDbId,
        recipeName,
        servings,
        startedAt: now,
        lastPersistedAt: now,

        // Step tracking
        stepIndex: 0,
        steps,

        // Checklists
        ingredientChecklist: checklists?.ingredients?.reduce((acc, item) => ({ ...acc, [item]: false }), {}) || {},
        utensilChecklist: checklists?.utensils?.reduce((acc, item) => ({ ...acc, [item]: false }), {}) || {},

        // Timers - clear any previous timers
        timers: {},

        // Session status
        sessionStatus: 'active',
      });
    },

    advanceStep: () => {
      const { stepIndex, steps } = get();
      if (stepIndex < steps.length - 1) {
        set({ stepIndex: stepIndex + 1 });
      }
    },

    goToStep: (index: number) => {
      const { steps } = get();
      if (index >= 0 && index < steps.length) {
        set({ stepIndex: index });
      }
    },

    updateStepStatus: (stepId: string, status: CookingStep['status']) => {
      const { steps } = get();
      const updatedSteps = steps.map((step: CookingStep) =>
        step.id === stepId ? { ...step, status } : step
      );
      set({ steps: updatedSteps });
    },

    addStepNote: (stepId: string, notes: string) => {
      const { steps } = get();
      const updatedSteps = steps.map((step: CookingStep) =>
        step.id === stepId ? { ...step, notes } : step
      );
      set({ steps: updatedSteps });
    },

    completeCurrentStep: () => {
      const { stepIndex, steps } = get();
      if (stepIndex >= 0 && stepIndex < steps.length) {
        const updatedSteps = steps.map((step: CookingStep, index: number) =>
          index === stepIndex ? { ...step, status: 'done' as const } : step
        );

        set({
          steps: updatedSteps,
          stepIndex: stepIndex < steps.length - 1 ? stepIndex + 1 : stepIndex,
          lastPersistedAt: Date.now(),
        });
      }
    },

    undoStep: () => {
      const { stepIndex, steps } = get();
      if (stepIndex >= 0 && stepIndex < steps.length) {
        const updatedSteps = steps.map((step: CookingStep, index: number) =>
          index === stepIndex ? { ...step, status: 'pending' as const } : step
        );

        set({
          steps: updatedSteps,
          stepIndex: stepIndex > 0 ? stepIndex - 1 : stepIndex,
          lastPersistedAt: Date.now(),
        });
      }
    },

    toggleChecklist: (type: 'ingredient' | 'utensil', itemId: string, value?: boolean) => {
      const { ingredientChecklist, utensilChecklist } = get();
      const checklist = type === 'ingredient' ? ingredientChecklist : utensilChecklist;
      const currentValue = checklist[itemId] || false;
      const newValue = value !== undefined ? value : !currentValue;

      if (type === 'ingredient') {
        set({ ingredientChecklist: { ...checklist, [itemId]: newValue } });
      } else {
        set({ utensilChecklist: { ...checklist, [itemId]: newValue } });
      }
    },

    startTimer: (timerId: string, stepId: string, label: string, durationMs: number) => {
      // Validate timer ID follows pattern
      const expectedId = `timer_${stepId}`;
      if (timerId !== expectedId) {
        console.warn(`Timer ID mismatch: expected ${expectedId}, got ${timerId}. Using expected ID.`);
        timerId = expectedId;
      }

      const { timers } = get();
      const existingTimer = timers[timerId];

      const now = Date.now();
      const targetAt = now + durationMs;

      // Schedule notification asynchronously (non-blocking)
      const notificationPromise = scheduleTimerNotification(timerId, label, Math.ceil(durationMs / 1000));

      // Preserve initialDurationMs if timer already exists (for reset functionality)
      const initialDurationMs = existingTimer?.initialDurationMs ?? durationMs;

      // Update timer state immediately
      set({
        timers: {
          ...timers,
          [timerId]: {
            id: timerId,
            stepId, // REQUIRED: associates timer with step
            label,
            targetAt,
            remainingMs: durationMs,
            initialDurationMs, // Preserve original duration if timer exists
            lastTickedAt: now,
            status: 'running',
          },
        },
      });

      // Store notification ID when it becomes available
      notificationPromise.then(notificationId => {
        if (notificationId) {
          const currentTimers = get().timers;
          const timer = currentTimers[timerId];
          if (timer && timer.status === 'running') {
            set({
              timers: {
                ...currentTimers,
                [timerId]: {
                  ...timer,
                  notificationId,
                },
              },
            });
          }
        }
      }).catch(error => {
        console.error(`Failed to schedule notification for timer ${timerId}:`, error);
      });
    },

    pauseTimer: (timerId: string) => {
      const { timers } = get();
      const timer = timers[timerId];
      if (timer) {
        const now = Date.now();
        const elapsed = now - timer.lastTickedAt;

        // Cancel notification if it exists
        if (timer.notificationId) {
          cancelTimerNotification(timer.notificationId).catch(error => {
            console.error(`Failed to cancel notification for timer ${timerId}:`, error);
          });
        }

        set({
          timers: {
            ...timers,
            [timerId]: {
              ...timer,
              remainingMs: Math.max(0, timer.remainingMs - elapsed),
              lastTickedAt: now,
              status: 'paused',
              notificationId: undefined, // Clear notification ID
            },
          },
        });
      }
    },

    resumeTimer: (timerId: string) => {
      const { timers } = get();
      const timer = timers[timerId];
      if (!timer || timer.status !== 'paused') {
        return; // Only resume paused timers
      }

      const now = Date.now();
      const targetAt = now + timer.remainingMs;

      // Schedule notification asynchronously (non-blocking)
      const notificationPromise = scheduleTimerNotification(
        timerId,
        timer.label,
        Math.ceil(timer.remainingMs / 1000)
      );

      // Update existing timer in-place (preserve initialDurationMs)
      set({
        timers: {
          ...timers,
          [timerId]: {
            ...timer,
            targetAt,
            lastTickedAt: now,
            status: 'running',
            // Keep initialDurationMs unchanged
          },
        },
      });

      // Store notification ID when it becomes available
      notificationPromise.then(notificationId => {
        if (notificationId) {
          const currentTimers = get().timers;
          const currentTimer = currentTimers[timerId];
          if (currentTimer && currentTimer.status === 'running') {
            set({
              timers: {
                ...currentTimers,
                [timerId]: {
                  ...currentTimer,
                  notificationId,
                },
              },
            });
          }
        }
      }).catch(error => {
        console.error(`Failed to schedule notification for timer ${timerId}:`, error);
      });
    },

    completeTimer: (timerId: string) => {
      const { timers } = get();
      const timer = timers[timerId];
      if (timer) {
        // Cancel notification if it exists
        if (timer.notificationId) {
          cancelTimerNotification(timer.notificationId).catch(error => {
            console.error(`Failed to cancel notification for timer ${timerId}:`, error);
          });
        }

        set({
          timers: {
            ...timers,
            [timerId]: {
              ...timer,
              status: 'completed',
              notificationId: undefined, // Clear notification ID
            },
          },
        });
      }
    },

    resetTimer: (timerId: string) => {
      const { timers } = get();
      const timer = timers[timerId];
      if (timer) {
        // Cancel notification if it exists
        if (timer.notificationId) {
          cancelTimerNotification(timer.notificationId).catch(error => {
            console.error(`Failed to cancel notification for timer ${timerId}:`, error);
          });
        }

        // Reinitialize timer to its initial duration (NOT delete)
        set({
          timers: {
            ...timers,
            [timerId]: {
              ...timer,
              remainingMs: timer.initialDurationMs,
              status: 'idle',
              targetAt: null,
              lastTickedAt: Date.now(),
              notificationId: undefined, // Clear notification ID
            },
          },
        });
      }
    },

    markSessionCompleted: ({ }) => {
      const { sessionId, recipeId, recipeDbId, recipeName, startedAt, completionHistory } = get();
      if (!recipeId || !startedAt || !sessionId) return;

      // Check if this session already has a completion entry (prevent duplicates)
      const existingEntry = completionHistory.find(
        (item: CompletionHistoryItem) => item.historyId.startsWith(`${sessionId}_`)
      );

      if (existingEntry) {
        console.log('[markSessionCompleted] Session already completed, skipping duplicate');
        return;
      }

      const completedAt = Date.now();
      const durationMs = completedAt - startedAt;
      // Use sessionId for deterministic history ID (prevents duplicates)
      const historyId = `${sessionId}_${completedAt}`;

      const sessionRecipeId = recipeId || recipeDbId || `unknown_${historyId}`;

      const historyItem: CompletionHistoryItem = {
        historyId,
        recipeId: sessionRecipeId,
        recipeDbId,
        recipeName: recipeName || null,
        completedAt,
        durationMs,
        source: 'local',
        supabaseSyncState: 'pending',
        retryCount: 0,
      };

      set({
        sessionStatus: 'completed',
        completionHistory: [...completionHistory, historyItem],
      });

      // Automatically trigger sync to Supabase
      get().queueCompletionSync();
    },

    resumeSessionFromStorage: () => {
      const { sessionStatus, timers } = get();
      if (sessionStatus !== 'active') return;

      const now = Date.now();
      const updatedTimers = { ...timers };
      let hasUpdates = false;

      // Iterate through all timers and recalculate remaining time
      Object.keys(updatedTimers).forEach(timerId => {
        const timer = updatedTimers[timerId];
        if (timer.status === 'running' && timer.targetAt !== null) {
          const remainingMs = Math.max(0, timer.targetAt - now);
          updatedTimers[timerId] = {
            ...timer,
            remainingMs,
            lastTickedAt: now,
            status: remainingMs === 0 ? 'completed' : 'running',
          };
          hasUpdates = true;
        }
      });

      // Update state only if there were timer updates
      if (hasUpdates) {
        set({
          timers: updatedTimers,
          lastPersistedAt: now,
        });
      }
    },

    recordCompletionSyncResult: (historyId: string, status: CompletionHistoryItem['supabaseSyncState']) => {
      const { completionHistory } = get();
      const updatedHistory = completionHistory.map((item: CompletionHistoryItem) =>
        item.historyId === historyId ? { ...item, supabaseSyncState: status } : item
      );
      set({ completionHistory: updatedHistory });
    },

    selectHasActiveCookingSession: () => get().sessionStatus === 'active',

    getTimersForStep: (stepId: string): TimerState[] => {
      const { timers } = get();
      return Object.values(timers).filter((t: any): t is TimerState => t.stepId === stepId);
    },

    getTimerRemainingMs: (timerId: string): number => {
      const { timers } = get();
      const timer = timers[timerId];
      if (!timer) return 0;

      if (timer.status === 'running' && timer.targetAt !== null) {
        const remainingMs = Math.max(0, timer.targetAt - Date.now());
        // Auto-complete timer if it has reached zero
        if (remainingMs <= 0 && timer.status !== 'completed') {
          // Call completeTimer internally (this is the ONLY state mutation)
          get().completeTimer(timerId);
          return 0;
        }
        return remainingMs;
      }

      return timer.remainingMs;
    },

    queueCompletionSync: () => {
      // Immediately trigger sync for simplicity (Option B: no flag needed)
      get().flushCompletionSyncQueue();
    },

    flushCompletionSyncQueue: async () => {
      await processCompletionSyncQueue({
        get: () => get(),
        set: (state) => set(state),
        recordCompletionSyncResult: (historyId: string, status: CompletionHistoryItem['supabaseSyncState']) =>
          get().recordCompletionSyncResult(historyId, status),
      });
    },

    clearLocalHistory: () => {
      const { completionHistory } = get();
      // Keep only entries that are synced to Supabase (either source='synced' or supabaseSyncState='synced')
      const syncedHistory = completionHistory.filter((item: CompletionHistoryItem) =>
        item.source === 'synced' || item.supabaseSyncState === 'synced'
      );
      set({ completionHistory: syncedHistory });
    },

    clearAllHistory: () => {
      set({ completionHistory: [] });
    },

    mergeRemoteCompletionHistory: (remoteItems: CompletionHistoryItem[], clearLocal: boolean = false) => {
      // If clearLocal is true, replace entirely with remote (even if empty)
      if (clearLocal) {
        const sanitizedRemote = filterValidCompletionHistoryItems(remoteItems, {
          logDroppedItems: true,
          context: 'remote history',
        });
        set({ completionHistory: sanitizedRemote });
        return;
      }

      const { completionHistory } = get();

      // Sanitize both local and remote history before merging to prevent corrupted data from crashing selectors
      const sanitizedLocal = filterValidCompletionHistoryItems(completionHistory, {
        logDroppedItems: true,
        context: 'local history',
      });
      const sanitizedRemote = filterValidCompletionHistoryItems(remoteItems, {
        logDroppedItems: true,
        context: 'remote history',
      });

      // Deduplicate local history by historyId before merging (keep first occurrence)
      const deduplicatedLocal = Array.from(
        new Map(sanitizedLocal.map((item: CompletionHistoryItem) => [item.historyId, item])).values()
      );

      const historyMap = new Map<string, CompletionHistoryItem>();

      // Add all existing local items first (local takes precedence)
      deduplicatedLocal.forEach((item: CompletionHistoryItem) => {
        historyMap.set(item.historyId, item);
      });

      // Add remote items, skipping if historyId already exists
      sanitizedRemote.forEach(item => {
        if (!historyMap.has(item.historyId)) {
          historyMap.set(item.historyId, item);
        }
      });

      // Convert map back to array and sort by completedAt descending
      const mergedHistory = Array.from(historyMap.values()).sort(
        (a, b) => b.completedAt - a.completedAt
      );

      set({ completionHistory: mergedHistory });
    },

    resetSession: () => {
      set({
        sessionId: null,
        recipeId: null,
        recipeDbId: null,
        recipeName: null,
        servings: 1,
        startedAt: null,
        lastPersistedAt: null,
        stepIndex: 0,
        steps: [],
        ingredientChecklist: {},
        utensilChecklist: {},
        timers: {},
        sessionStatus: 'idle',
      });
    },
  };
}
