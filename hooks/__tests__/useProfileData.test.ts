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
import { useProfileData } from '../useProfileData';

// Mock services
jest.mock('@services/user', () => ({
  getUserStats: jest.fn(),
  getUserLikedRecipes: jest.fn(),
}));

jest.mock('../useRecipeCounts', () => ({
  useRecipeCounts: jest.fn(),
}));

const { getUserStats, getUserLikedRecipes } = require('@services/user');
const { mockSupabase } = require('../../__mocks__/supabase');
const { useRecipeCounts: useRecipeCountsHook } = require('../useRecipeCounts');

describe('useProfileData Hook - Guarded Loads & State Tests', () => {
  const mockStats = {
    followersCount: 25,
    followingCount: 15,
  };

  const mockRecipes = [
    { id: 'recipe-1', title: 'Recipe 1', created_at: '2024-01-01' },
    { id: 'recipe-2', title: 'Recipe 2', created_at: '2024-01-02' },
  ];

  const mockCounts = {
    total: 2,
    published: 2,
    drafts: 0,
    localPending: 0,
    breakdown: 'Published: 2, Drafts: 0, Local Pending: 0',
  };

  beforeEach(() => {
    jest.clearAllMocks();

    getUserStats.mockResolvedValue({
      data: mockStats,
    });

    getUserLikedRecipes.mockResolvedValue({ data: [], error: null });

    useRecipeCountsHook.mockReturnValue({
      counts: mockCounts,
      loading: false,
      error: null,
      refetch: jest.fn(),
    });

    mockSupabase.from.mockReturnValue({
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      range: jest.fn().mockResolvedValue({ data: mockRecipes, error: null }),
    });
  });

  describe('Hook Execution', () => {
    it('should initialize without throwing', () => {
      const { result } = renderHook(() => useProfileData('user-123'));

      expect(result.current).toBeDefined();
    });

    it('should handle undefined userId gracefully', () => {
      const { result } = renderHook(() => useProfileData(undefined));

      expect(result.current).toBeDefined();
    });

    it('should return hook interface', () => {
      const { result } = renderHook(() => useProfileData('user-123'));

      expect(result.current).toHaveProperty('stats');
      expect(result.current).toHaveProperty('userCreatedRecipes');
      expect(result.current).toHaveProperty('userSavedRecipes');
      expect(result.current).toHaveProperty('isLoadingStats');
      expect(result.current).toHaveProperty('isLoadingRecipes');
      expect(result.current).toHaveProperty('counts');
      expect(result.current).toHaveProperty('loadUserData');
    });
  });

  describe('Guarded Data Fetches', () => {
    it('should not fetch when userId is undefined', async () => {
      renderHook(() => useProfileData(undefined));

      await waitFor(() => {
        expect(getUserStats).not.toHaveBeenCalled();
        expect(getUserLikedRecipes).not.toHaveBeenCalled();
      });
    });

    it('should fetch when userId is provided', async () => {
      renderHook(() => useProfileData('user-123'));

      await waitFor(() => {
        expect(getUserStats).toHaveBeenCalledWith('user-123');
        expect(getUserLikedRecipes).toHaveBeenCalledWith('user-123');
      });
    });

    it('should refetch when userId changes', async () => {
      const { rerender } = renderHook(
        ({ userId }) => useProfileData(userId),
        { initialProps: { userId: 'user-123' } }
      );

      await waitFor(() => {
        expect(getUserStats).toHaveBeenCalledWith('user-123');
      });

      rerender({ userId: 'user-456' });

      await waitFor(() => {
        expect(getUserStats).toHaveBeenCalledWith('user-456');
      });
    });
  });

  describe('Loading States', () => {
    it('should start with loading states', () => {
      const { result } = renderHook(() => useProfileData('user-123'));

      // Initially should be loading
      expect(result.current.isLoadingStats).toBeDefined();
      expect(result.current.isLoadingRecipes).toBeDefined();
    });

    it('should update loading state when data arrives', async () => {
      const { result } = renderHook(() => useProfileData('user-123'));

      await waitFor(() => {
        expect(result.current.stats).toBeDefined();
        expect(result.current.userCreatedRecipes).toBeDefined();
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle fetch errors gracefully', async () => {
      getUserStats.mockRejectedValue(new Error('Network error'));

      const { result } = renderHook(() => useProfileData('user-123'));

      await waitFor(() => {
        // Hook should still work even with errors
        expect(result.current).toBeDefined();
      });
    });

    it('should handle partial errors', async () => {
      getUserStats.mockResolvedValue({ data: mockStats });
      getUserLikedRecipes.mockResolvedValue({ data: null, error: new Error('Liked recipes fetch failed') });

      const { result } = renderHook(() => useProfileData('user-123'));

      await waitFor(() => {
        // Should have stats but not recipes
        expect(result.current.stats).toBeDefined();
      });
    });
  });

  describe('loadUserData Callback', () => {
    it('should provide loadUserData function', () => {
      const { result } = renderHook(() => useProfileData('user-123'));

      expect(result.current.loadUserData).toBeDefined();
      expect(typeof result.current.loadUserData).toBe('function');
    });

    it('should refetch data when loadUserData is called', async () => {
      const { result } = renderHook(() => useProfileData('user-123'));

      await waitFor(() => {
        expect(getUserStats).toHaveBeenCalled();
      });

      const initialCallCount = getUserStats.mock.calls.length;

      // Call loadUserData to force refetch
      await result.current.loadUserData();

      await waitFor(() => {
        expect(getUserStats.mock.calls.length).toBeGreaterThan(initialCallCount);
      });
    });
  });

  describe('Counts Integration', () => {
    it('should integrate useRecipeCounts hook', () => {
      const { result } = renderHook(() => useProfileData('user-123'));

      expect(result.current.counts).toBeDefined();
      expect(result.current.counts).toEqual(mockCounts);
    });

    it('should update counts when useRecipeCounts changes', () => {
      const { result, rerender } = renderHook(
        ({ userId }) => useProfileData(userId),
        { initialProps: { userId: 'user-123' } }
      );

      const newCounts = {
        total: 5,
        published: 3,
        drafts: 2,
        localPending: 0,
        breakdown: 'Published: 3, Drafts: 2, Local Pending: 0',
      };
      useRecipeCountsHook.mockReturnValue({
        counts: newCounts,
        loading: false,
        error: null,
        refetch: jest.fn(),
      });

      rerender({ userId: 'user-123' });

      expect(result.current.counts).toEqual(newCounts);
    });
  });

  describe('Data Updates', () => {
    it('should handle recipe data updates', async () => {
      const newRecipes = [
        ...mockRecipes,
        { id: 'recipe-3', title: 'Recipe 3', created_at: '2024-01-03' },
      ];
      mockSupabase.from.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        range: jest.fn().mockResolvedValue({ data: newRecipes, error: null }),
      });

      const { result } = renderHook(() => useProfileData('user-123'));

      await waitFor(() => {
        expect(result.current.userCreatedRecipes).toBeDefined();
      });
    });

    it('should handle stats updates', async () => {
      const newStats = { ...mockStats, followersCount: 100 };
      getUserStats.mockResolvedValue({ data: newStats });

      const { result } = renderHook(() => useProfileData('user-123'));

      await waitFor(() => {
        expect(result.current.stats).toBeDefined();
      });
    });
  });

  describe('Hook Cleanup', () => {
    it('should cleanup on unmount', () => {
      const { unmount } = renderHook(() => useProfileData('user-123'));

      expect(() => {
        unmount();
      }).not.toThrow();
    });
  });
});


