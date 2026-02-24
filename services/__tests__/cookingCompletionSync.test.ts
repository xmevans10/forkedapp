jest.mock('@lib/logger', () => ({
  log: {
    error: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
  },
}));

// Mock Supabase client
const mockSupabaseUpsert = jest.fn();
jest.mock('@services/supabase', () => ({
  supabase: {
    from: jest.fn(() => ({
      upsert: mockSupabaseUpsert,
    })),
  },
}));

// Mock auth store
const mockUser = { id: 'test-user-id' };
jest.mock('@stores/authStore', () => ({
  useAuthStore: {
    getState: jest.fn(() => ({ user: mockUser })),
  },
}));

// Import after mocks
import { processCompletionSyncQueue } from '../cookingCompletionSync';
import type { CompletionHistoryItem, CookingModeSlice, CookingModeState } from '@stores/recipe/slices/cookingModeSlice';
import { log } from '@lib/logger';

describe('Cooking Completion Sync Service', () => {
  let mockHelpers: {
    get: jest.MockedFunction<() => CookingModeSlice>;
    set: jest.MockedFunction<(state: Partial<CookingModeState>) => void>;
    recordCompletionSyncResult: jest.MockedFunction<(historyId: string, status: CompletionHistoryItem['supabaseSyncState']) => void>;
  };

  let mockState: CookingModeSlice;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    mockSupabaseUpsert.mockResolvedValue({ error: null });

    mockState = {
      sessionId: null,
      recipeId: null,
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
      startCooking: jest.fn(),
      advanceStep: jest.fn(),
      goToStep: jest.fn(),
      updateStepStatus: jest.fn(),
      addStepNote: jest.fn(),
      completeCurrentStep: jest.fn(),
      undoStep: jest.fn(),
      toggleChecklist: jest.fn(),
      startTimer: jest.fn(),
      pauseTimer: jest.fn(),
      resumeTimer: jest.fn(),
      completeTimer: jest.fn(),
      resetTimer: jest.fn(),
      markSessionCompleted: jest.fn(),
      resumeSessionFromStorage: jest.fn(),
      recordCompletionSyncResult: jest.fn(),
      selectHasActiveCookingSession: jest.fn(),
      getTimersForStep: jest.fn(() => []),
      getTimerRemainingMs: jest.fn(() => 0),
      queueCompletionSync: jest.fn(),
      flushCompletionSyncQueue: jest.fn(),
      clearLocalHistory: jest.fn(),
      clearAllHistory: jest.fn(),
      mergeRemoteCompletionHistory: jest.fn(),
      resetSession: jest.fn(),
    };

    mockHelpers = {
      get: jest.fn(() => mockState),
      set: jest.fn(),
      recordCompletionSyncResult: jest.fn(),
    };
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('processCompletionSyncQueue', () => {
    it('does nothing when no pending items exist', async () => {
      mockState.completionHistory = [
        {
          historyId: 'history-1',
          recipeId: 'recipe-1',
          recipeDbId: 'recipe-db-1',
          completedAt: 1000,
          durationMs: 5000,
          source: 'local',
          supabaseSyncState: 'synced',
          retryCount: 0,
        },
      ];

      await processCompletionSyncQueue(mockHelpers);

      expect(mockHelpers.recordCompletionSyncResult).not.toHaveBeenCalled();
      expect(mockHelpers.set).not.toHaveBeenCalled();
    });

    it('processes pending items and marks them as synced on success', async () => {
      mockSupabaseUpsert.mockResolvedValue({ error: null });

      mockState.completionHistory = [
        {
          historyId: 'history-1',
          recipeId: 'recipe-1',
          recipeDbId: 'recipe-db-1',
          completedAt: 1000,
          durationMs: 5000,
          source: 'local',
          supabaseSyncState: 'pending',
          retryCount: 0,
        },
      ];

      await processCompletionSyncQueue(mockHelpers);

      expect(mockSupabaseUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: 'test-user-id',
          recipe_id: 'recipe-db-1',
          history_id: 'history-1',
          source: 'local',
          completed_at: new Date(1000).toISOString(),
          duration_ms: 5000,
        }),
        { onConflict: 'user_id,recipe_id,completed_at' }
      );
      expect(mockHelpers.recordCompletionSyncResult).toHaveBeenCalledWith('history-1', 'syncing');
      expect(mockHelpers.recordCompletionSyncResult).toHaveBeenCalledWith('history-1', 'synced');
    });

    it('processes pending items and handles retry logic on failure', async () => {
      mockSupabaseUpsert.mockResolvedValue({ error: { message: 'Network error' } });

      mockState.completionHistory = [
        {
          historyId: 'history-1',
          recipeId: 'recipe-1',
          recipeDbId: 'recipe-db-1',
          completedAt: 1000,
          durationMs: 5000,
          source: 'local',
          supabaseSyncState: 'pending',
          retryCount: 0,
        },
      ];

      await processCompletionSyncQueue(mockHelpers);

      expect(mockHelpers.recordCompletionSyncResult).toHaveBeenCalledWith('history-1', 'syncing');

      // Should increment retry count and keep as pending
      expect(mockHelpers.set).toHaveBeenCalledWith({
        completionHistory: expect.arrayContaining([
          expect.objectContaining({
            historyId: 'history-1',
            retryCount: 1,
          }),
        ]),
      });

      // Should not mark as failed yet (retryCount < 2)
      expect(mockHelpers.recordCompletionSyncResult).not.toHaveBeenCalledWith('history-1', 'failed');
    });

    it('marks items as failed after 3 retry attempts', async () => {
      mockSupabaseUpsert.mockResolvedValue({ error: { message: 'Network error' } });

      mockState.completionHistory = [
        {
          historyId: 'history-1',
          recipeId: 'recipe-1',
          recipeDbId: 'recipe-db-1',
          completedAt: 1000,
          durationMs: 5000,
          source: 'local',
          supabaseSyncState: 'pending',
          retryCount: 2, // Already at max retries
        },
      ];

      await processCompletionSyncQueue(mockHelpers);

      expect(mockHelpers.recordCompletionSyncResult).toHaveBeenCalledWith('history-1', 'syncing');
      expect(mockHelpers.recordCompletionSyncResult).toHaveBeenCalledWith('history-1', 'failed');

      expect(log.error).toHaveBeenCalledWith('[CookingCompletionSync] Sync failed', {
        historyId: 'history-1',
        recipeId: 'recipe-db-1',
        retryCount: 2,
        error: 'Network error',
      });
    });

    it('processes multiple pending items', async () => {
      mockSupabaseUpsert.mockResolvedValue({ error: null });

      mockState.completionHistory = [
        {
          historyId: 'history-1',
          recipeId: 'recipe-1',
          recipeDbId: 'recipe-db-1',
          completedAt: 1000,
          durationMs: 5000,
          source: 'local',
          supabaseSyncState: 'pending',
          retryCount: 0,
        },
        {
          historyId: 'history-2',
          recipeId: 'recipe-2',
          recipeDbId: 'recipe-db-2',
          completedAt: 2000,
          durationMs: 6000,
          source: 'local',
          supabaseSyncState: 'synced', // Already synced
          retryCount: 0,
        },
        {
          historyId: 'history-3',
          recipeId: 'recipe-3',
          recipeDbId: 'recipe-db-3',
          completedAt: 3000,
          durationMs: 7000,
          source: 'local',
          supabaseSyncState: 'pending',
          retryCount: 1,
        },
      ];

      await processCompletionSyncQueue(mockHelpers);

      // Should only process the two pending items
      expect(mockHelpers.recordCompletionSyncResult).toHaveBeenCalledWith('history-1', 'syncing');
      expect(mockHelpers.recordCompletionSyncResult).toHaveBeenCalledWith('history-1', 'synced');
      expect(mockHelpers.recordCompletionSyncResult).toHaveBeenCalledWith('history-3', 'syncing');
      expect(mockHelpers.recordCompletionSyncResult).toHaveBeenCalledWith('history-3', 'synced');

      // Should not process the already synced item
      expect(mockHelpers.recordCompletionSyncResult).not.toHaveBeenCalledWith('history-2', expect.anything());
    });

    it('handles errors during sync and logs them', async () => {
      mockSupabaseUpsert.mockResolvedValue({ error: { message: 'Database error' } });

      mockState.completionHistory = [
        {
          historyId: 'history-1',
          recipeId: 'recipe-1',
          recipeDbId: 'recipe-db-1',
          completedAt: 1000,
          durationMs: 5000,
          source: 'local',
          supabaseSyncState: 'pending',
          retryCount: 0,
        },
      ];

      await processCompletionSyncQueue(mockHelpers);

      expect(log.error).toHaveBeenCalledWith('[CookingCompletionSync] Sync failed', {
        historyId: 'history-1',
        recipeId: 'recipe-db-1',
        retryCount: 0,
        error: 'Database error',
      });
    });
  });
});
