// Mock supabase FIRST - hooks import services that import supabase at module load
jest.mock('@services/supabase', () => {
  const { mockSupabase } = require('../../__mocks__/supabase');
  return { supabase: mockSupabase };
});

// Mock expo-linking and expo-auth-session - authStore imports auth.ts which uses these
jest.mock('expo-linking', () => ({
  makeRedirectUri: jest.fn(() => 'forked://auth/callback'),
  createURL: jest.fn(),
}));

jest.mock('expo-auth-session', () => ({
  makeRedirectUri: jest.fn(() => 'forked://auth/callback'),
  AuthRequest: jest.fn(),
  AuthSession: jest.fn(),
}));

import { renderHook, waitFor, act } from '@testing-library/react-native';
import { useCookingHistory, type UseCookingHistoryReturn } from '../useCookingHistory';

// Mock stores
jest.mock('@stores', () => ({
  useRecipeStore: jest.fn(),
}));
jest.mock('@stores/authStore', () => ({
  useAuthStore: jest.fn(),
}));

// Mock services
jest.mock('@services/cookingHistory', () => ({
  fetchRemoteCompletionHistory: jest.fn(),
}));

jest.mock('@services/recipes/crud', () => ({
  getRecipeById: jest.fn(),
}));

jest.mock('@services/reviewService', () => ({
  getUserRecipeReviews: jest.fn(),
}));

jest.mock('@stores/selectors/cookingModeSelectors', () => ({
  cookingHistorySelectors: {
    getGroupedHistoryByDay: jest.fn(),
  },
}));

const { useAuthStore } = require('@stores/authStore');
const { useRecipeStore } = require('@stores');
const { fetchRemoteCompletionHistory } = require('@services/cookingHistory');
const { getRecipeById } = require('@services/recipes/crud');
const { getUserRecipeReviews } = require('@services/reviewService');
const { cookingHistorySelectors } = require('@stores/selectors/cookingModeSelectors');

const waitForRemoteIdle = async (result: { current: UseCookingHistoryReturn }) => {
  await waitFor(() => {
    expect(result.current.isLoadingRemote).toBe(false);
  });
};

describe('useCookingHistory Hook', () => {
  const mockUser = { id: 'user-123' };
  const mockCompletionHistory: any[] = [];
  const mockMergeRemoteCompletionHistory = jest.fn();
  const mockClearLocalHistory = jest.fn();
  const mockRemoteItem = {
    historyId: 'remote-1',
    recipeId: 'remote-recipe',
    completedAt: 1763436896764,
    durationMs: 2000,
    source: 'synced' as const,
    supabaseSyncState: 'synced' as const,
  };

  const generateRemoteItems = (count: number) =>
    Array.from({ length: count }, (_, index) => ({
      ...mockRemoteItem,
      historyId: `remote-${index}`,
    }));

  const mockGroupedHistory = new Map([
    ['2024-01-15', [
      {
        historyId: '1',
        recipeId: 'recipe-1',
        recipeDbId: '11111111-1111-1111-1111-111111111111',
        completedAt: 1763436896764,
        durationMs: 1000,
        source: 'local',
        supabaseSyncState: 'pending',
      },
    ]],
  ]);

  beforeEach(() => {
    jest.clearAllMocks();

    // Setup default mocks
    (useAuthStore as jest.Mock).mockReturnValue({ user: mockUser });
    (useRecipeStore as jest.Mock).mockReturnValue({
      completionHistory: mockCompletionHistory,
      clearLocalHistory: mockClearLocalHistory,
      mergeRemoteCompletionHistory: mockMergeRemoteCompletionHistory,
    });

    (cookingHistorySelectors.getGroupedHistoryByDay as jest.Mock).mockReturnValue(new Map());
    (fetchRemoteCompletionHistory as jest.Mock).mockResolvedValue([]);
    (getRecipeById as jest.Mock).mockResolvedValue({ title: 'Test Recipe' });
    (getUserRecipeReviews as jest.Mock).mockResolvedValue({ data: new Map(), error: null });
  });

  describe('Initial State', () => {
    it('initializes with correct default values', async () => {
      const { result } = renderHook(() => useCookingHistory());

      await waitForRemoteIdle(result);

      expect(fetchRemoteCompletionHistory).toHaveBeenCalled();
      expect(result.current.filter).toBe('all');
      expect(result.current.hasHistory).toBe(false);
      expect(result.current.hasMoreRemote).toBe(false);
      expect(result.current.remoteError).toBeNull();
    });

    it('returns grouped history from selector', async () => {
      (cookingHistorySelectors.getGroupedHistoryByDay as jest.Mock).mockReturnValue(mockGroupedHistory);
      const { result } = renderHook(() => useCookingHistory());

      await waitForRemoteIdle(result);
      expect(fetchRemoteCompletionHistory).toHaveBeenCalled();

      expect(result.current.groupedHistory).toEqual(mockGroupedHistory);
    });
  });

  describe('Remote History Fetching', () => {
    it('does not fetch remote history when user is not authenticated', async () => {
      (useAuthStore as jest.Mock).mockReturnValue({ user: null });

      const { result } = renderHook(() => useCookingHistory());
      await waitForRemoteIdle(result);
      expect(fetchRemoteCompletionHistory).not.toHaveBeenCalled();
    });

    it('fetches remote history when user is authenticated', async () => {
      (fetchRemoteCompletionHistory as jest.Mock).mockResolvedValue([mockRemoteItem]);

      const { result } = renderHook(() => useCookingHistory());
      await waitForRemoteIdle(result);

      await waitFor(() => {
        expect(fetchRemoteCompletionHistory).toHaveBeenCalledWith(mockUser.id, 100, 0);
      });

      expect(mockMergeRemoteCompletionHistory).toHaveBeenCalledWith([mockRemoteItem], true);
    });

    it('loadMoreRemoteHistory fetches additional pages when available', async () => {
      (fetchRemoteCompletionHistory as jest.Mock)
        .mockResolvedValueOnce(generateRemoteItems(100))
        .mockResolvedValueOnce([]);

      const { result } = renderHook(() => useCookingHistory());

      await waitFor(() => {
        expect(fetchRemoteCompletionHistory).toHaveBeenCalledTimes(1);
      });
      await waitForRemoteIdle(result);

      await act(async () => {
        await result.current.loadMoreRemoteHistory();
      });

      expect(fetchRemoteCompletionHistory).toHaveBeenCalledTimes(2);
      expect(fetchRemoteCompletionHistory).toHaveBeenLastCalledWith(mockUser.id, 100, 100);
    });

    it('avoids loading more when no additional remote history exists', async () => {
      (fetchRemoteCompletionHistory as jest.Mock).mockResolvedValueOnce([mockRemoteItem]);

      const { result } = renderHook(() => useCookingHistory());

      await waitFor(() => {
        expect(fetchRemoteCompletionHistory).toHaveBeenCalledTimes(1);
      });
      await waitForRemoteIdle(result);

      await act(async () => {
        await result.current.loadMoreRemoteHistory();
      });

      expect(fetchRemoteCompletionHistory).toHaveBeenCalledTimes(1);
    });

    it('retryRemoteSync clears remote error after a successful retry', async () => {
      (fetchRemoteCompletionHistory as jest.Mock)
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce([]);

      const { result } = renderHook(() => useCookingHistory());

      await waitFor(() => {
        expect(fetchRemoteCompletionHistory).toHaveBeenCalledTimes(1);
      });
      await waitForRemoteIdle(result);

      await waitFor(() => {
        expect(result.current.remoteError).toBe('Network error');
      });

      await act(async () => {
        await result.current.retryRemoteSync();
      });

      await waitFor(() => {
        expect(fetchRemoteCompletionHistory).toHaveBeenCalledTimes(2);
      });

      await waitFor(() => {
        expect(result.current.remoteError).toBeNull();
      });
    });
  });

  describe('Recipe Info Loading', () => {
    it('fetches recipe info for visible recipes', async () => {
      (cookingHistorySelectors.getGroupedHistoryByDay as jest.Mock).mockReturnValue(mockGroupedHistory);
      const { result } = renderHook(() => useCookingHistory());

      await waitForRemoteIdle(result);
      await waitFor(() => {
        expect(getRecipeById).toHaveBeenCalledWith('11111111-1111-1111-1111-111111111111');
      });
    });

    it('updates recipe info when fetch completes', async () => {
      (cookingHistorySelectors.getGroupedHistoryByDay as jest.Mock).mockReturnValue(mockGroupedHistory);
      const { result } = renderHook(() => useCookingHistory());

      await waitForRemoteIdle(result);
      await waitFor(() => {
        expect(result.current.recipeInfo.get('recipe-1')).toEqual({
          id: 'recipe-1',
          title: 'Test Recipe',
          isLoading: false,
          review: null,
        });
      });
    });
  });

  describe('Filter Management', () => {
    it('changes filter when setFilter is called', async () => {
      const { result } = renderHook(() => useCookingHistory());

      await waitForRemoteIdle(result);
      act(() => {
        result.current.setFilter('7');
      });

      expect(result.current.filter).toBe('7');
      expect(cookingHistorySelectors.getGroupedHistoryByDay).toHaveBeenCalledWith(
        { completionHistory: [] },
        7
      );
    });
  });

  describe('History Management', () => {
    it('clears local history when clearHistory is called', async () => {
      const { result } = renderHook(() => useCookingHistory());

      await waitForRemoteIdle(result);
      act(() => {
        result.current.clearHistory();
      });

      expect(mockClearLocalHistory).toHaveBeenCalled();
    });

    it('updates hasHistory based on completionHistory length', async () => {
      const mockStoreWithHistory = {
        completionHistory: [{ historyId: '1' }],
        clearLocalHistory: mockClearLocalHistory,
        mergeRemoteCompletionHistory: mockMergeRemoteCompletionHistory,
      };

      (useRecipeStore as jest.Mock).mockReturnValue(mockStoreWithHistory);

      const { result } = renderHook(() => useCookingHistory());

      await waitForRemoteIdle(result);
      expect(result.current.hasHistory).toBe(true);
    });
  });
});
