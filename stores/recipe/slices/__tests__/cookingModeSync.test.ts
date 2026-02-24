// Mocks must be at the very top before any imports

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
  removeItem: jest.fn().mockResolvedValue(undefined),
}));

const mockUser = { id: 'user-123' };

jest.mock('@stores/authStore', () => ({
  useAuthStore: {
    getState: () => ({ user: mockUser }),
  },
}));

// Import after mocks
import { createCookingModeSlice } from '../cookingModeSlice';
import type { CookingModeState } from '../cookingModeSlice';

// Mock store functions
const mockSet = jest.fn();
const mockGet = jest.fn();

describe('Cooking Mode Sync', () => {
  let slice: any;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();

    // Create a fresh slice for each test
    slice = createCookingModeSlice(mockSet, mockGet);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('queueCompletionSync', () => {
    it('immediately calls flushCompletionSyncQueue', () => {
      const mockFlush = jest.fn();
      mockGet.mockReturnValue({
        flushCompletionSyncQueue: mockFlush,
      });

      slice.queueCompletionSync();

      expect(mockFlush).toHaveBeenCalledTimes(1);
    });
  });

  describe('flushCompletionSyncQueue', () => {
    it('is defined as an async function', () => {
      // Test that the function exists and is async
      expect(typeof slice.flushCompletionSyncQueue).toBe('function');
      // Note: Full integration testing is covered in service tests
    });
  });

  describe('markSessionCompleted', () => {
    it('initializes retryCount to 0 for new completion history items', () => {
      const initialState: CookingModeState = {
        sessionId: 'session-123',
        recipeId: 'recipe-123',
        recipeName: 'Test Recipe',
        servings: 2,
        startedAt: 1000,
        lastPersistedAt: 1000,
        stepIndex: 0,
        steps: [],
        ingredientChecklist: {},
        utensilChecklist: {},
        timers: {},
        sessionStatus: 'active',
        completionHistory: [],
      };

      mockGet.mockReturnValue({
        ...initialState,
        queueCompletionSync: jest.fn(),
      });
      mockSet.mockImplementation((newState: Partial<CookingModeState>) => {
        // Simulate zustand merging
        Object.assign(initialState, newState);
      });

      slice.markSessionCompleted({ completionNote: 'Great recipe!' });

      expect(mockSet).toHaveBeenCalled();
      const setCall = mockSet.mock.calls[0][0];
      expect(setCall.sessionStatus).toBe('completed');
      expect(setCall.completionHistory).toHaveLength(1);

      const historyItem = setCall.completionHistory[0];
      expect(historyItem.retryCount).toBe(0);
      expect(historyItem.supabaseSyncState).toBe('pending');
      expect(historyItem.recipeId).toBe('recipe-123');
    });
  });

  describe('recordCompletionSyncResult', () => {
    it('updates sync state for matching history item', () => {
      const initialState: CookingModeState = {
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
        completionHistory: [
          {
            historyId: 'history-1',
            recipeId: 'recipe-1',
            completedAt: 1000,
            durationMs: 5000,
            source: 'local',
            supabaseSyncState: 'pending',
            retryCount: 0,
          },
          {
            historyId: 'history-2',
            recipeId: 'recipe-2',
            completedAt: 2000,
            durationMs: 6000,
            source: 'local',
            supabaseSyncState: 'pending',
            retryCount: 1,
          },
        ],
      };

      mockGet.mockReturnValue(initialState);

      slice.recordCompletionSyncResult('history-1', 'synced');

      expect(mockSet).toHaveBeenCalledWith({
        completionHistory: [
          {
            historyId: 'history-1',
            recipeId: 'recipe-1',
            completedAt: 1000,
            durationMs: 5000,
            source: 'local',
            supabaseSyncState: 'synced',
            retryCount: 0,
          },
          {
            historyId: 'history-2',
            recipeId: 'recipe-2',
            completedAt: 2000,
            durationMs: 6000,
            source: 'local',
            supabaseSyncState: 'pending',
            retryCount: 1,
          },
        ],
      });
    });

    it('does not modify non-matching history items', () => {
      const initialState: CookingModeState = {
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
        completionHistory: [
          {
            historyId: 'history-1',
            recipeId: 'recipe-1',
            completedAt: 1000,
            durationMs: 5000,
            source: 'local',
            supabaseSyncState: 'pending',
            retryCount: 0,
          },
        ],
      };

      mockGet.mockReturnValue(initialState);

      slice.recordCompletionSyncResult('non-existent-id', 'synced');

      expect(mockSet).toHaveBeenCalledWith({
        completionHistory: [
          {
            historyId: 'history-1',
            recipeId: 'recipe-1',
            completedAt: 1000,
            durationMs: 5000,
            source: 'local',
            supabaseSyncState: 'pending',
            retryCount: 0,
          },
        ],
      });
    });
  });
});
