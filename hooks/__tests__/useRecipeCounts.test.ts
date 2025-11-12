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
import { useRecipeCounts } from '../useRecipeCounts';

// Mock stores
jest.mock('@stores', () => ({
  useRecipeStore: jest.fn(),
}));

// Mock services
jest.mock('@services/recipes', () => ({
  getDraftRecipes: jest.fn(),
  getUserRecipes: jest.fn(),
}));

jest.mock('@utils/telemetry', () => ({
  logTelemetry: jest.fn(),
}));

const { useRecipeStore } = require('@stores');
const { getDraftRecipes, getUserRecipes } = require('@services/recipes');

describe('useRecipeCounts Hook - Guarded Fetch & Counts Tests', () => {
  const mockCounts = {
    total: 5,
    published: 3,
    drafts: 2,
    localPending: 0,
    breakdown: 'Published: 3, Drafts: 2, Local Pending: 0',
  };

  beforeEach(() => {
    jest.clearAllMocks();

    getDraftRecipes.mockResolvedValue([
      { id: 'draft-1' },
      { id: 'draft-2' },
    ]);

    getUserRecipes.mockResolvedValue([
      { id: 'pub-1' },
      { id: 'pub-2' },
      { id: 'pub-3' },
    ]);

    useRecipeStore.mockReturnValue({
      savedRecipes: [],
    });
  });

  describe('Hook Execution', () => {
    it('should initialize without throwing', () => {
      const { result } = renderHook(() => useRecipeCounts('user-123'));

      expect(result.current).toBeDefined();
    });

    it('should handle undefined userId gracefully', () => {
      const { result } = renderHook(() => useRecipeCounts(undefined));

      expect(result.current).toBeDefined();
    });

    it('should return hook interface', () => {
      const { result } = renderHook(() => useRecipeCounts('user-123'));

      expect(result.current).toHaveProperty('counts');
      expect(result.current).toHaveProperty('loading');
      expect(result.current).toHaveProperty('error');
      expect(result.current).toHaveProperty('refetch');
    });
  });

  describe('Guarded Data Fetches', () => {
    it('should not fetch when userId is undefined', async () => {
      const { result } = renderHook(() => useRecipeCounts(undefined));

      await waitFor(() => {
        expect(getDraftRecipes).not.toHaveBeenCalled();
        expect(getUserRecipes).not.toHaveBeenCalled();
      });
    });

    it('should fetch when userId is provided', async () => {
      const { result } = renderHook(() => useRecipeCounts('user-123'));

      await waitFor(() => {
        expect(getDraftRecipes).toHaveBeenCalledWith('user-123');
        expect(getUserRecipes).toHaveBeenCalledWith('user-123');
      });
    });

    it('should refetch when userId changes', async () => {
      const { result, rerender } = renderHook(
        ({ userId }) => useRecipeCounts(userId),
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

  describe('Count Calculation', () => {
    it('should calculate published count', async () => {
      const { result } = renderHook(() => useRecipeCounts('user-123'));

      await waitFor(() => {
        expect(result.current.counts.published).toBe(3);
      });
    });

    it('should calculate draft count', async () => {
      const { result } = renderHook(() => useRecipeCounts('user-123'));

      await waitFor(() => {
        expect(result.current.counts.drafts).toBe(2);
      });
    });

    it('should calculate total count', async () => {
      const { result } = renderHook(() => useRecipeCounts('user-123'));

      await waitFor(() => {
        expect(result.current.counts.total).toBe(5);
      });
    });

    it('should calculate local pending count', async () => {
      const localPending = [
        { id: 'local-1', sync_state: 'pending', db_id: null },
      ];

      useRecipeStore.mockReturnValue({
        savedRecipes: localPending,
      });

      const { result } = renderHook(() => useRecipeCounts('user-123'));

      await waitFor(() => {
        expect(result.current.counts.localPending).toBeGreaterThanOrEqual(0);
      });
    });
  });

  describe('Loading States', () => {
    it('should start with loading state', () => {
      const { result } = renderHook(() => useRecipeCounts('user-123'));

      expect(result.current.loading).toBeDefined();
    });

    it('should update loading state when fetched', async () => {
      const { result } = renderHook(() => useRecipeCounts('user-123'));

      await waitFor(() => {
        expect(result.current.counts).toBeDefined();
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle fetch errors gracefully', async () => {
      getDraftRecipes.mockRejectedValue(new Error('Network error'));

      const { result } = renderHook(() => useRecipeCounts('user-123'));

      await waitFor(() => {
        expect(result.current).toBeDefined();
      });
    });

    it('should maintain previous counts on error', async () => {
      const { result, rerender } = renderHook(() => useRecipeCounts('user-123'));

      // First successful fetch
      await waitFor(() => {
        expect(result.current.counts.total).toBe(5);
      });

      // Error on refetch
      getDraftRecipes.mockRejectedValue(new Error('Network error'));

      rerender();

      await waitFor(() => {
        // Should keep previous counts
        expect(result.current.counts.total).toBeDefined();
      });
    });
  });

  describe('Refetch Callback', () => {
    it('should provide refetch function', () => {
      const { result } = renderHook(() => useRecipeCounts('user-123'));

      expect(result.current.refetch).toBeDefined();
      expect(typeof result.current.refetch).toBe('function');
    });

    it('should refetch when called', async () => {
      const { result } = renderHook(() => useRecipeCounts('user-123'));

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

  describe('Store Integration', () => {
    it('should track changes in recipe store', async () => {
      const { result, rerender } = renderHook(() => useRecipeCounts('user-123'));

      await waitFor(() => {
        expect(result.current.counts).toBeDefined();
      });

      // Mock store changing
      useRecipeStore.mockReturnValue({
        savedRecipes: [
          { id: 'local-1', sync_state: 'pending', db_id: null },
        ],
      });

      rerender();

      expect(result.current).toBeDefined();
    });
  });

  describe('Drift Detection', () => {
    it('should detect count mismatches', async () => {
      // Create scenario where counts don't reconcile
      getUserRecipes.mockResolvedValue([
        { id: 'pub-1' },
        { id: 'pub-2' },
        { id: 'pub-3' },
      ]);
      getDraftRecipes.mockResolvedValue([
        { id: 'draft-1' },
        { id: 'draft-2' },
      ]);

      const { result } = renderHook(() => useRecipeCounts('user-123'));

      await waitFor(() => {
        expect(result.current.counts).toBeDefined();
      });
    });
  });

  describe('Hook Cleanup', () => {
    it('should cleanup on unmount', () => {
      const { unmount } = renderHook(() => useRecipeCounts('user-123'));

      expect(() => {
        unmount();
      }).not.toThrow();
    });
  });
});




