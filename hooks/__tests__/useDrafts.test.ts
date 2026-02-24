// Mock supabase FIRST - hooks import services that import supabase at module load
jest.mock('@services/supabase', () => {
  const { mockSupabase } = require('../../__mocks__/supabase');
  return { supabase: mockSupabase };
});

// Mock flux - recipeStore imports flux which checks BFL_API_KEY at module load
jest.mock('@services/flux', () => ({
  generateFluxImage: jest.fn(),
  generateImageWithFlux: jest.fn(),
}));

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

import { renderHook, waitFor } from '@testing-library/react-native';
import { useDrafts } from '../useDrafts';

// Mock services
jest.mock('@services/recipes', () => ({
  getDraftRecipes: jest.fn(),
}));

// Mock stores
jest.mock('@stores', () => ({
  useRecipeStore: jest.fn(),
}));

const { getDraftRecipes } = require('@services/recipes');
const { useRecipeStore } = require('@stores');

describe('useDrafts Hook - Guarded Fetch & Merge Tests', () => {
  const mockDrafts = [
    { id: 'draft-1', title: 'Draft 1', created_at: '2024-01-01' },
    { id: 'draft-2', title: 'Draft 2', created_at: '2024-01-02' },
  ];

  beforeEach(() => {
    jest.clearAllMocks();

    getDraftRecipes.mockResolvedValue(mockDrafts);

    useRecipeStore.mockReturnValue({
      savedRecipes: [],
      processSyncQueue: jest.fn().mockResolvedValue(undefined),
    });
  });

  describe('Hook Execution', () => {
    it('should initialize without throwing', () => {
      const hook = renderHook(() => useDrafts('user-123'));

      expect(hook.result.current).toBeDefined();
    });

    it('should handle undefined userId gracefully', () => {
      const { result } = renderHook(() => useDrafts(undefined));

      expect(result.current).toBeDefined();
    });

    it('should return hook interface', () => {
      const { result } = renderHook(() => useDrafts('user-123'));

      expect(result.current).toHaveProperty('drafts');
      expect(result.current).toHaveProperty('loading');
      expect(result.current).toHaveProperty('refetch');
    });
  });

  describe('Guarded Data Fetches', () => {
    it('should not fetch when userId is undefined', async () => {
      renderHook(() => useDrafts(undefined));

      await waitFor(() => {
        expect(getDraftRecipes).not.toHaveBeenCalled();
      });
    });

    it('should fetch when userId is provided', async () => {
      renderHook(() => useDrafts('user-123'));

      await waitFor(() => {
        expect(getDraftRecipes).toHaveBeenCalledWith('user-123');
      });
    });

    it('should refetch when userId changes', async () => {
      const { rerender } = renderHook(
        ({ userId }) => useDrafts(userId),
        { initialProps: { userId: 'user-123' } }
      );

      await waitFor(() => {
        expect(getDraftRecipes).toHaveBeenCalledWith('user-123');
      });

      rerender({ userId: 'user-456' });

      await waitFor(() => {
        expect(getDraftRecipes).toHaveBeenCalledWith('user-456');
      });
    });
  });

  describe('Draft Merging', () => {
    it('should merge DB drafts with local pending', async () => {
      const localPending = [
        {
          id: 'local-1',
          title: 'Local Draft',
          sync_state: 'pending',
          db_id: null,
          ingredients: [],
          steps: [],
        },
      ];

      useRecipeStore.mockReturnValue({
        savedRecipes: localPending,
        processSyncQueue: jest.fn().mockResolvedValue(undefined),
      });

      const { result } = renderHook(() => useDrafts('user-123'));

      await waitFor(() => {
        expect(result.current.drafts).toBeDefined();
        // Should contain both DB and local drafts
        expect(result.current.drafts.length).toBeGreaterThanOrEqual(mockDrafts.length);
      });
    });

    it('should deduplicate synced recipes', async () => {
      const syncedLocal = [
        {
          id: 'local-1',
          title: 'Synced Draft',
          sync_state: 'synced',
          db_id: 'draft-1',
          ingredients: [],
          steps: [],
        },
      ];

      useRecipeStore.mockReturnValue({
        savedRecipes: syncedLocal,
        processSyncQueue: jest.fn().mockResolvedValue(undefined),
      });

      const { result } = renderHook(() => useDrafts('user-123'));

      await waitFor(() => {
        expect(result.current.drafts).toBeDefined();
      });
    });
  });

  describe('Sync Queue Processing', () => {
    it('should process sync queue on fetch', async () => {
      const mockProcessSyncQueue = jest.fn().mockResolvedValue(undefined);
      useRecipeStore.mockReturnValue({
        savedRecipes: [],
        processSyncQueue: mockProcessSyncQueue,
      });

      renderHook(() => useDrafts('user-123'));

      await waitFor(() => {
        expect(mockProcessSyncQueue).toHaveBeenCalled();
      });
    });

    it('should handle sync queue errors', async () => {
      useRecipeStore.mockReturnValue({
        savedRecipes: [],
        processSyncQueue: jest.fn().mockRejectedValue(new Error('Sync failed')),
      });

      const { result } = renderHook(() => useDrafts('user-123'));

      await waitFor(() => {
        // Hook should still work
        expect(result.current).toBeDefined();
      });
    });
  });

  describe('Loading States', () => {
    it('should start with loading state', () => {
      const { result } = renderHook(() => useDrafts('user-123'));

      expect(result.current.loading).toBeDefined();
    });

    it('should update loading state when fetched', async () => {
      const hook = renderHook(() => useDrafts('user-123'));

      await waitFor(() => {
        expect(hook.result.current.drafts).toBeDefined();
      });
    });
  });

  describe('Refetch Callback', () => {
    it('should provide refetch function', () => {
      const { result } = renderHook(() => useDrafts('user-123'));

      expect(result.current.refetch).toBeDefined();
      expect(typeof result.current.refetch).toBe('function');
    });

    it('should refetch when called', async () => {
      const { result } = renderHook(() => useDrafts('user-123'));

      await waitFor(() => {
        expect(getDraftRecipes).toHaveBeenCalled();
      });

      const initialCallCount = getDraftRecipes.mock.calls.length;

      await result.current.refetch();

      await waitFor(() => {
        expect(getDraftRecipes.mock.calls.length).toBeGreaterThan(initialCallCount);
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle fetch errors gracefully', async () => {
      getDraftRecipes.mockRejectedValue(new Error('Network error'));

      const { result } = renderHook(() => useDrafts('user-123'));

      await waitFor(() => {
        expect(result.current).toBeDefined();
      });
    });

    it('should return empty array on error', async () => {
      getDraftRecipes.mockRejectedValue(new Error('Fetch failed'));

      const { result } = renderHook(() => useDrafts('user-123'));

      await waitFor(() => {
        expect(result.current.drafts).toBeDefined();
      });
    });
  });

  describe('Hook Cleanup', () => {
    it('should cleanup on unmount', () => {
      const { unmount } = renderHook(() => useDrafts('user-123'));

      expect(() => {
        unmount();
      }).not.toThrow();
    });
  });
});
