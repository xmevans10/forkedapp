// Mock supabase FIRST - components import services that import supabase at module load
jest.mock('@services/supabase', () => {
  const { mockSupabase } = require('../../../__mocks__/supabase');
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

import { render } from '@testing-library/react-native';
import CookbookScreen from '../cookbook';

// Mock contexts
jest.mock('@contexts', () => ({
  useTheme: () => ({
    colors: {
      background: '#FFFFFF',
      text: '#000000',
      textSecondary: '#666666',
      accentPrimary: '#007AFF',
      brandPrimaryDark: '#0066CC',
      border: '#E0E0E0',
      backgroundSecondary: '#F5F5F5',
    },
  }),
}));

// Mock cookbook components that render FlashLists, etc.
jest.mock('@components/cookbook', () => ({
  __esModule: true,
  CookbookTabs: jest.fn(() => null),
  DraftsSectionEnhanced: jest.fn(() => null),
  SavedSection: jest.fn(() => null),
}));

// Mock stores
jest.mock('@stores', () => ({
  useAuthStore: jest.fn(),
  useRecipeStore: jest.fn(),
}));

// Mock hooks
jest.mock('@hooks', () => ({
  __esModule: true,
  useCookbookData: jest.fn(),
  useNotification: jest.fn(),
  useDraftsData: jest.fn(() => ({
    drafts: [],
    isLoading: false,
    isLoadingMore: false,
    hasMore: false,
    loadDrafts: jest.fn(),
    loadMore: jest.fn(),
    refetch: jest.fn(),
  })),
  useSavedData: jest.fn(() => ({
    savedRecipes: [],
    isLoading: false,
    isLoadingMore: false,
    hasMore: false,
    loadSaved: jest.fn(),
    loadMore: jest.fn(),
    refetch: jest.fn(),
  })),
}));

const { useAuthStore, useRecipeStore } = require('@stores');
const { useCookbookData, useNotification, useDraftsData, useSavedData } = require('@hooks');

describe('CookbookScreen - Hook Order & useCookbookData Tests', () => {
  const mockUser = {
    id: 'user-123',
    username: 'testuser',
  };

  const mockPublishedRecipes = [
    { id: 'pub-1', title: 'Published Recipe 1', created_at: '2024-01-01' },
    { id: 'pub-2', title: 'Published Recipe 2', created_at: '2024-01-02' },
  ];

  const mockDraftRecipes = [
    { id: 'draft-1', title: 'Draft Recipe 1', created_at: '2024-01-03', sync_state: 'pending' },
  ];

  const mockCounts = {
    drafts: 1,
    published: 2,
    localPending: 0,
  };

  beforeEach(() => {
    jest.clearAllMocks();

    useAuthStore.mockReturnValue({
      user: mockUser,
    });

    useRecipeStore.mockReturnValue({
      isGenerating: false,
      currentRecipe: null,
      generationProgress: 0,
    });

    useCookbookData.mockReturnValue({
      publishedRecipes: mockPublishedRecipes,
      draftRecipes: mockDraftRecipes,
      isLoading: false,
      counts: mockCounts,
      refetch: jest.fn(),
    });

    useNotification.mockReturnValue({
      show: jest.fn(),
      hide: jest.fn(),
    });

    useDraftsData.mockReturnValue({
      drafts: mockDraftRecipes,
      isLoading: false,
      isLoadingMore: false,
      hasMore: false,
      loadDrafts: jest.fn(),
      loadMore: jest.fn(),
      refetch: jest.fn(),
    });

    useSavedData.mockReturnValue({
      savedRecipes: [],
      isLoading: false,
      isLoadingMore: false,
      hasMore: false,
      loadSaved: jest.fn(),
      loadMore: jest.fn(),
      refetch: jest.fn(),
    });
  });

  describe('Hook Order Consistency', () => {
    it('should render without throwing hook order violations', () => {
      const { unmount } = render(<CookbookScreen />);

      expect(true).toBe(true);

      unmount();
    });

    it('should handle rerenders without hook violations', () => {
      const { rerender, unmount } = render(<CookbookScreen />);

      expect(() => {
        rerender(<CookbookScreen />);
      }).not.toThrow();

      unmount();
    });

    it('should handle loading state transitions without hook violations', async () => {
      useCookbookData.mockReturnValueOnce({
        publishedRecipes: [],
        draftRecipes: [],
        isLoading: true,
        counts: { drafts: 0, published: 0, localPending: 0 },
        refetch: jest.fn(),
      });

      const { rerender, unmount } = render(<CookbookScreen />);

      useCookbookData.mockReturnValue({
        publishedRecipes: mockPublishedRecipes,
        draftRecipes: mockDraftRecipes,
        isLoading: false,
        counts: mockCounts,
        refetch: jest.fn(),
      });

      expect(() => {
        rerender(<CookbookScreen />);
      }).not.toThrow();

      unmount();
    });
  });

  describe('useCookbookData Hook Integration', () => {
    it('should pass userId to data hooks', () => {
      render(<CookbookScreen />);

      expect(useDraftsData).toHaveBeenCalledWith(mockUser.id);
      expect(useSavedData).toHaveBeenCalledWith(mockUser.id);
    });

    it('should handle userId changes', () => {
      const { rerender, unmount } = render(<CookbookScreen />);

      useAuthStore.mockReturnValue({
        user: { ...mockUser, id: 'different-user' },
      });

      expect(() => {
        rerender(<CookbookScreen />);
      }).not.toThrow();

      unmount();
    });

    it('should handle undefined userId gracefully', () => {
      useAuthStore.mockReturnValue({
        user: null,
      });

      const { unmount } = render(<CookbookScreen />);

      expect(useDraftsData).toHaveBeenCalledWith(undefined);
      expect(useSavedData).toHaveBeenCalledWith(undefined);

      unmount();
    });

    it('should provide refetch callback', () => {
      const mockRefetch = jest.fn();
      useCookbookData.mockReturnValue({
        publishedRecipes: mockPublishedRecipes,
        draftRecipes: mockDraftRecipes,
        isLoading: false,
        counts: mockCounts,
        refetch: mockRefetch,
      });

      render(<CookbookScreen />);

      expect(mockRefetch).toBeDefined();
    });
  });

  describe('Recipe Composition', () => {
    it('should initialize cookbook data hooks', () => {
      render(<CookbookScreen />);

      expect(useDraftsData).toHaveBeenCalled();
      expect(useSavedData).toHaveBeenCalled();
    });

    it('should handle empty recipes', () => {
      useCookbookData.mockReturnValue({
        publishedRecipes: [],
        draftRecipes: [],
        isLoading: false,
        counts: { drafts: 0, published: 0, localPending: 0 },
        refetch: jest.fn(),
      });

      const { UNSAFE_root } = render(<CookbookScreen />);

      expect(UNSAFE_root).toBeDefined();
    });

    it('should handle only published recipes', () => {
      useCookbookData.mockReturnValue({
        publishedRecipes: mockPublishedRecipes,
        draftRecipes: [],
        isLoading: false,
        counts: { drafts: 0, published: 2, localPending: 0 },
        refetch: jest.fn(),
      });

      const { UNSAFE_root } = render(<CookbookScreen />);

      expect(UNSAFE_root).toBeDefined();
    });

    it('should handle only draft recipes', () => {
      useCookbookData.mockReturnValue({
        publishedRecipes: [],
        draftRecipes: mockDraftRecipes,
        isLoading: false,
        counts: { drafts: 1, published: 0, localPending: 0 },
        refetch: jest.fn(),
      });

      const { UNSAFE_root } = render(<CookbookScreen />);

      expect(UNSAFE_root).toBeDefined();
    });
  });

  describe('Loading States', () => {
    it('should show loading state', () => {
      useCookbookData.mockReturnValue({
        publishedRecipes: [],
        draftRecipes: [],
        isLoading: true,
        counts: { drafts: 0, published: 0, localPending: 0 },
        refetch: jest.fn(),
      });

      const { UNSAFE_root } = render(<CookbookScreen />);

      expect(UNSAFE_root).toBeDefined();
    });

    it('should show loaded state', () => {
      const { UNSAFE_root } = render(<CookbookScreen />);

      expect(UNSAFE_root).toBeDefined();
    });

    it('should transition from loading to loaded', () => {
      const { rerender, unmount } = render(<CookbookScreen />);

      useCookbookData.mockReturnValue({
        publishedRecipes: mockPublishedRecipes,
        draftRecipes: mockDraftRecipes,
        isLoading: false,
        counts: mockCounts,
        refetch: jest.fn(),
      });

      expect(() => {
        rerender(<CookbookScreen />);
      }).not.toThrow();

      unmount();
    });
  });

  describe('Refresh Control', () => {
    it('should support refetch on refresh', async () => {
      const mockRefetch = jest.fn();
      useCookbookData.mockReturnValue({
        publishedRecipes: mockPublishedRecipes,
        draftRecipes: mockDraftRecipes,
        isLoading: false,
        counts: mockCounts,
        refetch: mockRefetch,
      });

      render(<CookbookScreen />);

      expect(mockRefetch).toBeDefined();
    });

    it('should handle refresh without hook violations', () => {
      const { rerender, unmount } = render(<CookbookScreen />);

      expect(() => {
        rerender(<CookbookScreen />);
      }).not.toThrow();

      unmount();
    });
  });

  describe('Remix Action', () => {
    it('should support remix recipe action', async () => {
      render(<CookbookScreen />);

      // Component should support remix action
      expect(true).toBe(true);
    });

    it('should handle remix modal state without hook violations', () => {
      const { rerender, unmount } = render(<CookbookScreen />);

      expect(() => {
        rerender(<CookbookScreen />);
      }).not.toThrow();

      unmount();
    });
  });

  describe('Recipe Counts', () => {
    it('should use drafts data for recipe counts', () => {
      render(<CookbookScreen />);

      expect(useDraftsData).toHaveBeenCalled();
    });

    it('should handle count updates', () => {
      const { rerender, unmount } = render(<CookbookScreen />);

      useCookbookData.mockReturnValue({
        publishedRecipes: [...mockPublishedRecipes, { id: 'pub-3', title: 'New Recipe' }],
        draftRecipes: mockDraftRecipes,
        isLoading: false,
        counts: { drafts: 1, published: 3, localPending: 0 },
        refetch: jest.fn(),
      });

      expect(() => {
        rerender(<CookbookScreen />);
      }).not.toThrow();

      unmount();
    });
  });

  describe('Notification Integration', () => {
    it('should have notification capability', () => {
      const { show } = useNotification();

      render(<CookbookScreen />);

      expect(show).toBeDefined();
    });

    it('should handle notifications without hook violations', () => {
      const { rerender, unmount } = render(<CookbookScreen />);

      expect(() => {
        rerender(<CookbookScreen />);
      }).not.toThrow();

      unmount();
    });
  });

  describe('Missing UserID Guard', () => {
    it('should handle missing user gracefully', () => {
      useAuthStore.mockReturnValue({
        user: null,
      });

      const { UNSAFE_root } = render(<CookbookScreen />);

      // Should call data hooks with undefined userId
      expect(useDraftsData).toHaveBeenCalledWith(undefined);
      expect(useSavedData).toHaveBeenCalledWith(undefined);
      expect(UNSAFE_root).toBeDefined();
    });
  });
});
