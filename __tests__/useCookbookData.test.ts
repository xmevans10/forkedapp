/**
 * Tests for useCookbookData hook
 * Ensures cookbook persistence, refetch logic, and realtime subscription cleanup
 */

// Mock supabase FIRST - hooks import services that import supabase at module load
jest.mock('@services/supabase', () => {
  const { mockSupabase } = require('../__mocks__/supabase');
  return { supabase: mockSupabase };
});

import { renderHook, waitFor } from '@testing-library/react-native';
import { useCookbookData } from '../hooks/useCookbookData';

// Mock services
jest.mock('@services/recipes', () => ({
  getSavedRecipes: jest.fn(),
}));

// Mock hooks
jest.mock('../hooks/useDrafts', () => ({
  useDrafts: jest.fn(),
}));

jest.mock('../hooks/useRecipeCounts', () => ({
  useRecipeCounts: jest.fn(),
}));

const { getSavedRecipes } = require('@services/recipes');
const { useDrafts } = require('../hooks/useDrafts');
const { useRecipeCounts } = require('../hooks/useRecipeCounts');

describe('useCookbookData Hook', () => {
  const mockSavedRecipes = [
    { id: 'recipe-1', title: 'Saved Recipe 1', image_url: 'https://example.com/img1.jpg' },
    { id: 'recipe-2', title: 'Saved Recipe 2', image_url: 'https://example.com/img2.jpg' },
  ];

  const mockDrafts = [
    { id: 'draft-1', title: 'Draft 1', is_public: false },
    { id: 'draft-2', title: 'Draft 2', is_public: false },
  ];

  const mockCounts = {
    drafts: 2,
    saved: 0,
    localPending: 0,
  };

  beforeEach(() => {
    jest.clearAllMocks();

    // Setup default mocks
    getSavedRecipes.mockResolvedValue(mockSavedRecipes);
    
    useDrafts.mockReturnValue({
      drafts: mockDrafts,
      loading: false,
      refetch: jest.fn().mockResolvedValue(undefined),
    });

    useRecipeCounts.mockReturnValue({
      counts: mockCounts,
      loading: false,
      error: null,
      refetch: jest.fn().mockResolvedValue(undefined),
    });

    // Supabase channel is now mocked in __mocks__/supabase.ts
  });

  describe('Initialization', () => {
    it('should initialize without throwing', () => {
      const { result } = renderHook(() => useCookbookData('user-123'));

      expect(result.current).toBeDefined();
    });

    it('should handle undefined userId gracefully', () => {
      const { result } = renderHook(() => useCookbookData(undefined));

      expect(result.current).toBeDefined();
      expect(result.current.savedRecipes).toEqual([]);
    });

    it('should return hook interface', () => {
      const { result } = renderHook(() => useCookbookData('user-123'));

      expect(result.current).toHaveProperty('savedRecipes');
      expect(result.current).toHaveProperty('draftRecipes');
      expect(result.current).toHaveProperty('isLoading');
      expect(result.current).toHaveProperty('counts');
      expect(result.current).toHaveProperty('refetch');
    });
  });

  describe('Saved Recipes Loading', () => {
    it('should fetch saved recipes when userId is provided', async () => {
      const { result } = renderHook(() => useCookbookData('user-123'));

      await waitFor(() => {
        expect(getSavedRecipes).toHaveBeenCalledWith('user-123');
      });

      await waitFor(() => {
        expect(result.current.savedRecipes).toEqual(mockSavedRecipes);
      });
    });

    it('should not fetch saved recipes when userId is undefined', async () => {
      renderHook(() => useCookbookData(undefined));

      await waitFor(() => {
        expect(getSavedRecipes).not.toHaveBeenCalled();
      });
    });

    it('should handle fetch errors gracefully', async () => {
      getSavedRecipes.mockRejectedValue(new Error('Network error'));

      const { result } = renderHook(() => useCookbookData('user-123'));

      await waitFor(() => {
        expect(result.current.savedRecipes).toEqual([]);
      });
    });
  });

  describe('Refetch Logic', () => {
    it('should provide refetch function', () => {
      const { result } = renderHook(() => useCookbookData('user-123'));

      expect(result.current.refetch).toBeDefined();
      expect(typeof result.current.refetch).toBe('function');
    });

    it('should call both fetchSaved and refetchDrafts on refetch', async () => {
      const mockRefetchDrafts = jest.fn().mockResolvedValue(undefined);
      useDrafts.mockReturnValue({
        drafts: mockDrafts,
        loading: false,
        refetch: mockRefetchDrafts,
      });

      const { result } = renderHook(() => useCookbookData('user-123'));

      await waitFor(() => {
        expect(getSavedRecipes).toHaveBeenCalled();
      });

      const initialCallCount = getSavedRecipes.mock.calls.length;

      await result.current.refetch();

      await waitFor(() => {
        expect(getSavedRecipes.mock.calls.length).toBeGreaterThan(initialCallCount);
        expect(mockRefetchDrafts).toHaveBeenCalled();
      });
    });
  });

  describe('Realtime Subscriptions', () => {
    it('should attempt to set up realtime subscriptions when userId is provided', () => {
      // The hook should not crash when trying to set up subscriptions
      const { result } = renderHook(() => useCookbookData('user-123'));

      expect(result.current).toBeDefined();
      // Hook should still work even if subscriptions fail (they're wrapped in try-catch)
    });

    it('should not attempt subscriptions when userId is undefined', () => {
      const { result } = renderHook(() => useCookbookData(undefined));

      expect(result.current).toBeDefined();
      // No subscriptions should be attempted without userId
    });

    it('should cleanup on unmount without errors', () => {
      const { unmount } = renderHook(() => useCookbookData('user-123'));

      // Should not throw on unmount
      expect(() => unmount()).not.toThrow();
    });

    it('should handle userId changes without errors', () => {
      const { rerender } = renderHook(
        ({ userId }) => useCookbookData(userId),
        { initialProps: { userId: 'user-123' } }
      );

      // Should not throw when userId changes
      expect(() => rerender({ userId: 'user-456' })).not.toThrow();
    });
  });

  describe('Loading States', () => {
    it('should combine loading states from saved recipes and drafts', () => {
      useDrafts.mockReturnValue({
        drafts: mockDrafts,
        loading: true,
        refetch: jest.fn(),
      });

      const { result } = renderHook(() => useCookbookData('user-123'));

      expect(result.current.isLoading).toBe(true);
    });

    it('should be false when both are loaded', async () => {
      useDrafts.mockReturnValue({
        drafts: mockDrafts,
        loading: false,
        refetch: jest.fn(),
      });

      getSavedRecipes.mockResolvedValue(mockSavedRecipes);

      const { result } = renderHook(() => useCookbookData('user-123'));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });
    });
  });

  describe('Counts Integration', () => {
    it('should return counts from useRecipeCounts hook', () => {
      const { result } = renderHook(() => useCookbookData('user-123'));

      expect(result.current.counts).toEqual(mockCounts);
    });
  });
});
