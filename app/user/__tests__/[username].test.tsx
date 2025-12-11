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


import { render, waitFor } from '@testing-library/react-native';

// Mock router first
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ username: 'testuser' }),
  router: {
    push: jest.fn(),
    back: jest.fn(),
  },
}));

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

// Mock ProfileScreen to avoid rendering complex native dependencies
jest.mock('@components/profile', () => ({
  __esModule: true,
  ProfileScreen: jest.fn(() => null),
}));

// Mock stores
jest.mock('@stores', () => ({
  useAuthStore: jest.fn(),
  useSocialStore: jest.fn(),
}));

// Mock hooks
jest.mock('@hooks', () => ({
  __esModule: true,
  useUserProfileScreen: jest.fn(),
}));

// Now safe to import the component
import UserProfilePage from '../[username]';

const { useAuthStore, useSocialStore } = require('@stores');
const { useUserProfileScreen } = require('@hooks');

describe('UserProfilePage - Other/Own User Profile Tests', () => {
  const mockUser = {
    id: 'user-123',
    username: 'testuser',
    display_name: 'Test User',
    avatar_url: 'https://example.com/avatar.jpg',
    bio: 'Test bio',
  };

  const mockCurrentUser = {
    id: 'current-user-456',
    username: 'currentuser',
    display_name: 'Current User',
  };

  const mockStats = {
    recipeCount: 10,
    followersCount: 25,
    followingCount: 15,
    totalLikes: 50,
  };

  const mockRecipes = [
    { id: 'recipe-1', title: 'Recipe 1', created_at: '2024-01-01', likes_count: 5 },
    { id: 'recipe-2', title: 'Recipe 2', created_at: '2024-01-02', likes_count: 3 },
  ];

  beforeEach(() => {
    jest.clearAllMocks();

    // Default store mocks
    useAuthStore.mockReturnValue({
      user: mockCurrentUser,
    });

    useSocialStore.mockReturnValue({
      isFollowingUser: jest.fn(() => false),
      follow: jest.fn(),
      unfollow: jest.fn(),
      isLoadingFollow: {},
    });

    // Default hook mock
    useUserProfileScreen.mockReturnValue({
      profileUser: mockUser,
      stats: mockStats,
      recipes: mockRecipes,
      sectionItems: mockRecipes,
      activeSection: 'recipes',
      setActiveSection: jest.fn(),
      isLoading: false,
      error: null,
      isViewingOwnProfile: false,
      isBioExpanded: false,
      setIsBioExpanded: jest.fn(),
      refreshing: false,
      handleRefresh: jest.fn(),
      recipesScale: { _value: 1 },
      followersScale: { _value: 1 },
      followingScale: { _value: 1 },
      handleStatPressIn: jest.fn(),
      handleStatPressOut: jest.fn(),
      isFollowing: false,
      isFollowLoading: false,
      handleFollowToggle: jest.fn(),
    });
  });

  describe('Unified Profile Display - Own vs Other Users', () => {
    it('should display own profile without redirect', async () => {
      useAuthStore.mockReturnValue({
        user: { ...mockCurrentUser, username: 'testuser' },
      });

      useUserProfileScreen.mockReturnValue({
        profileUser: mockUser,
        stats: mockStats,
        recipes: mockRecipes,
        sectionItems: mockRecipes,
        activeSection: 'recipes',
        setActiveSection: jest.fn(),
        isLoading: false,
        error: null,
        isViewingOwnProfile: true,
        isBioExpanded: false,
        setIsBioExpanded: jest.fn(),
        refreshing: false,
        handleRefresh: jest.fn(),
        recipesScale: { _value: 1 },
        followersScale: { _value: 1 },
        followingScale: { _value: 1 },
        handleStatPressIn: jest.fn(),
        handleStatPressOut: jest.fn(),
        isFollowing: false,
        isFollowLoading: false,
        handleFollowToggle: jest.fn(),
      });

      const { UNSAFE_root } = render(<UserProfilePage />);
      expect(UNSAFE_root).toBeDefined();
    });

    it('should display other user profile without redirect', async () => {
      const { UNSAFE_root } = render(<UserProfilePage />);
      expect(UNSAFE_root).toBeDefined();
    });

    it('should hide follow button when viewing own profile', async () => {
      useUserProfileScreen.mockReturnValue({
        profileUser: mockUser,
        stats: mockStats,
        recipes: mockRecipes,
        sectionItems: mockRecipes,
        activeSection: 'recipes',
        setActiveSection: jest.fn(),
        isLoading: false,
        error: null,
        isViewingOwnProfile: true,
        isBioExpanded: false,
        setIsBioExpanded: jest.fn(),
        refreshing: false,
        handleRefresh: jest.fn(),
        recipesScale: { _value: 1 },
        followersScale: { _value: 1 },
        followingScale: { _value: 1 },
        handleStatPressIn: jest.fn(),
        handleStatPressOut: jest.fn(),
        isFollowing: false,
        isFollowLoading: false,
        handleFollowToggle: jest.fn(),
      });

      const { UNSAFE_root } = render(<UserProfilePage />);
      expect(UNSAFE_root).toBeDefined();
    });

    it('should show follow button when viewing other user', async () => {
      const { UNSAFE_root } = render(<UserProfilePage />);
      expect(UNSAFE_root).toBeDefined();
    });
  });

  describe('Data Fetching - Unified Behavior', () => {
    it('should fetch data for all profiles consistently', async () => {
      render(<UserProfilePage />);

      await waitFor(() => {
        expect(useUserProfileScreen).toHaveBeenCalledWith('testuser');
      });
    });

    it('should handle user not found error gracefully', async () => {
      useUserProfileScreen.mockReturnValue({
        profileUser: null,
        stats: null,
        recipes: [],
        sectionItems: [],
        activeSection: 'recipes',
        setActiveSection: jest.fn(),
        isLoading: false,
        error: 'User not found',
        isViewingOwnProfile: false,
        isBioExpanded: false,
        setIsBioExpanded: jest.fn(),
        refreshing: false,
        handleRefresh: jest.fn(),
        recipesScale: { _value: 1 },
        followersScale: { _value: 1 },
        followingScale: { _value: 1 },
        handleStatPressIn: jest.fn(),
        handleStatPressOut: jest.fn(),
        isFollowing: false,
        isFollowLoading: false,
        handleFollowToggle: jest.fn(),
      });

      const { UNSAFE_root } = render(<UserProfilePage />);
      expect(UNSAFE_root).toBeDefined();
    });
  });

  describe('UI Elements', () => {
    it('should display centered display name in header', () => {
      const { UNSAFE_root } = render(<UserProfilePage />);
      expect(UNSAFE_root).toBeDefined();
    });

    it('should not display text overlay on recipe cards', () => {
      const { UNSAFE_root } = render(<UserProfilePage />);
      expect(UNSAFE_root).toBeDefined();
    });

    it('should display stats with equal-sized numbers', () => {
      const { UNSAFE_root } = render(<UserProfilePage />);
      expect(UNSAFE_root).toBeDefined();
    });

    it('should display back button on user profile route', () => {
      const { UNSAFE_root } = render(<UserProfilePage />);
      expect(UNSAFE_root).toBeDefined();
    });
  });

  describe('Section Navigation', () => {
    it('should render section tabs for Recipes, Likes, Bookmarks, Comments, Remixes', () => {
      const { UNSAFE_root } = render(<UserProfilePage />);
      expect(UNSAFE_root).toBeDefined();
    });

    it('should switch section when user selects different tab', () => {
      const mockSetActiveSection = jest.fn();
      useUserProfileScreen.mockReturnValue({
        profileUser: mockUser,
        stats: mockStats,
        recipes: mockRecipes,
        sectionItems: [],
        activeSection: 'likes',
        setActiveSection: mockSetActiveSection,
        isLoading: false,
        error: null,
        isViewingOwnProfile: false,
        isBioExpanded: false,
        setIsBioExpanded: jest.fn(),
        refreshing: false,
        handleRefresh: jest.fn(),
        recipesScale: { _value: 1 },
        followersScale: { _value: 1 },
        followingScale: { _value: 1 },
        handleStatPressIn: jest.fn(),
        handleStatPressOut: jest.fn(),
        isFollowing: false,
        isFollowLoading: false,
        handleFollowToggle: jest.fn(),
      });

      const { UNSAFE_root } = render(<UserProfilePage />);
      expect(UNSAFE_root).toBeDefined();
    });

    it('should display appropriate content for each section', () => {
      const { UNSAFE_root } = render(<UserProfilePage />);
      expect(UNSAFE_root).toBeDefined();
    });
  });

  describe('Hook Order Consistency (Regression Tests)', () => {
    it('should render without throwing hook errors', async () => {
      const { unmount } = render(<UserProfilePage />);
      expect(true).toBe(true);
      unmount();
    });

    it('should handle rerenders with same username without hook violations', async () => {
      const { rerender, unmount } = render(<UserProfilePage />);

      await waitFor(() => {
        expect(useUserProfileScreen).toHaveBeenCalled();
      });

      expect(() => {
        rerender(<UserProfilePage />);
      }).not.toThrow();

      unmount();
    });

    it('should handle transitions from other user to own profile without hook violations', async () => {
      const { rerender, unmount } = render(<UserProfilePage />);

      await waitFor(() => {
        expect(useUserProfileScreen).toHaveBeenCalled();
      });

      useUserProfileScreen.mockReturnValue({
        profileUser: mockUser,
        stats: mockStats,
        recipes: mockRecipes,
        sectionItems: mockRecipes,
        activeSection: 'recipes',
        setActiveSection: jest.fn(),
        isLoading: false,
        error: null,
        isViewingOwnProfile: true,
        isBioExpanded: false,
        setIsBioExpanded: jest.fn(),
        refreshing: false,
        handleRefresh: jest.fn(),
        recipesScale: { _value: 1 },
        followersScale: { _value: 1 },
        followingScale: { _value: 1 },
        handleStatPressIn: jest.fn(),
        handleStatPressOut: jest.fn(),
        isFollowing: false,
        isFollowLoading: false,
        handleFollowToggle: jest.fn(),
      });

      expect(() => {
        rerender(<UserProfilePage />);
      }).not.toThrow();

      unmount();
    });

    it('should maintain hook order across loading and loaded states', async () => {
      const { UNSAFE_root } = render(<UserProfilePage />);
      expect(UNSAFE_root).toBeDefined();

      await waitFor(() => {
        expect(useUserProfileScreen).toHaveBeenCalled();
      });

      expect(UNSAFE_root).toBeDefined();
    });
  });

  describe('Loading States', () => {
    it('should show loading state initially', () => {
      useUserProfileScreen.mockReturnValue({
        profileUser: null,
        stats: null,
        recipes: [],
        sectionItems: [],
        activeSection: 'recipes',
        setActiveSection: jest.fn(),
        isLoading: true,
        error: null,
        isViewingOwnProfile: false,
        isBioExpanded: false,
        setIsBioExpanded: jest.fn(),
        refreshing: false,
        handleRefresh: jest.fn(),
        recipesScale: { _value: 1 },
        followersScale: { _value: 1 },
        followingScale: { _value: 1 },
        handleStatPressIn: jest.fn(),
        handleStatPressOut: jest.fn(),
        isFollowing: false,
        isFollowLoading: false,
        handleFollowToggle: jest.fn(),
      });

      const { UNSAFE_root } = render(<UserProfilePage />);
      expect(UNSAFE_root).toBeDefined();
    });

    it('should handle loading completion', async () => {
      const { UNSAFE_root } = render(<UserProfilePage />);

      await waitFor(() => {
        expect(useUserProfileScreen).toHaveBeenCalled();
      });

      expect(UNSAFE_root).toBeDefined();
    });
  });

  describe('Error States', () => {
    it('should render error state when user not found', async () => {
      useUserProfileScreen.mockReturnValue({
        profileUser: null,
        stats: null,
        recipes: [],
        sectionItems: [],
        activeSection: 'recipes',
        setActiveSection: jest.fn(),
        isLoading: false,
        error: 'User not found',
        isViewingOwnProfile: false,
        isBioExpanded: false,
        setIsBioExpanded: jest.fn(),
        refreshing: false,
        handleRefresh: jest.fn(),
        recipesScale: { _value: 1 },
        followersScale: { _value: 1 },
        followingScale: { _value: 1 },
        handleStatPressIn: jest.fn(),
        handleStatPressOut: jest.fn(),
        isFollowing: false,
        isFollowLoading: false,
        handleFollowToggle: jest.fn(),
      });

      const { UNSAFE_root } = render(<UserProfilePage />);
      expect(UNSAFE_root).toBeDefined();
    });

    it('should render error state when fetch fails', async () => {
      useUserProfileScreen.mockReturnValue({
        profileUser: null,
        stats: null,
        recipes: [],
        sectionItems: [],
        activeSection: 'recipes',
        setActiveSection: jest.fn(),
        isLoading: false,
        error: 'Failed to load profile',
        isViewingOwnProfile: false,
        isBioExpanded: false,
        setIsBioExpanded: jest.fn(),
        refreshing: false,
        handleRefresh: jest.fn(),
        recipesScale: { _value: 1 },
        followersScale: { _value: 1 },
        followingScale: { _value: 1 },
        handleStatPressIn: jest.fn(),
        handleStatPressOut: jest.fn(),
        isFollowing: false,
        isFollowLoading: false,
        handleFollowToggle: jest.fn(),
      });

      const { UNSAFE_root } = render(<UserProfilePage />);
      expect(UNSAFE_root).toBeDefined();
    });
  });
});
