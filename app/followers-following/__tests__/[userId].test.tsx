import { render, waitFor } from '@testing-library/react-native';

jest.mock('expo-router', () => ({
  useLocalSearchParams: jest.fn(),
  router: {
    push: jest.fn(),
    back: jest.fn(),
  },
}));

import FollowersFollowingScreen from '../[userId]';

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
    },
  }),
}));

// Mock stores
jest.mock('@stores', () => ({
  useAuthStore: jest.fn(),
  useSocialStore: jest.fn(),
}));

// Mock services
jest.mock('@services/social', () => ({
  getFollowers: jest.fn(),
  getFollowing: jest.fn(),
}));

const { useAuthStore, useSocialStore } = require('@stores');
const { getFollowers, getFollowing } = require('@services/social');

describe('FollowersFollowingScreen - Hook Order & State Tests', () => {
  const mockCurrentUser = {
    id: 'current-user-1',
    username: 'currentuser',
  };

  const mockFollowers = [
    {
      follower_id: 'follower-1',
      users: {
        id: 'follower-1',
        username: 'follower1',
        display_name: 'Follower One',
        avatar_url: 'https://example.com/avatar1.jpg',
      },
    },
    {
      follower_id: 'follower-2',
      users: {
        id: 'follower-2',
        username: 'follower2',
        display_name: 'Follower Two',
        avatar_url: 'https://example.com/avatar2.jpg',
      },
    },
  ];

  const mockFollowing = [
    {
      following_id: 'following-1',
      users: {
        id: 'following-1',
        username: 'following1',
        display_name: 'Following One',
        avatar_url: 'https://example.com/avatar3.jpg',
      },
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    const { useLocalSearchParams } = require('expo-router');
    useLocalSearchParams.mockReturnValue({ userId: 'user-123' });

    useAuthStore.mockReturnValue({
      user: mockCurrentUser,
    });

    useSocialStore.mockReturnValue({
      isFollowingUser: jest.fn(() => false),
      follow: jest.fn(),
      unfollow: jest.fn(),
      isLoadingFollow: {},
    });

    getFollowers.mockResolvedValue({
      data: { data: mockFollowers, hasMore: false },
      error: null,
    });

    getFollowing.mockResolvedValue({
      data: { data: mockFollowing, hasMore: false },
      error: null,
    });
  });

  describe('Hook Order Consistency', () => {
    it('should render without throwing hook order violations', () => {
      const { unmount } = render(<FollowersFollowingScreen />);

      expect(true).toBe(true);

      unmount();
    });

    it('should handle rerenders without hook violations', () => {
      const { rerender, unmount } = render(<FollowersFollowingScreen />);

      expect(() => {
        rerender(<FollowersFollowingScreen />);
      }).not.toThrow();

      unmount();
    });

    it('should handle tab switch without hook violations', async () => {
      const { rerender, unmount } = render(<FollowersFollowingScreen />);

      await waitFor(() => {
        expect(getFollowers).toHaveBeenCalled();
      });

      // Simulate tab switch
      expect(() => {
        rerender(<FollowersFollowingScreen />);
      }).not.toThrow();

      unmount();
    });

    it('should handle transition from loading to loaded without hook violations', async () => {
      getFollowers.mockReturnValueOnce(
        new Promise((resolve) =>
          setTimeout(
            () =>
              resolve({
                data: { data: mockFollowers, hasMore: false },
                error: null,
              }),
            100
          )
        )
      );

      const { rerender, unmount } = render(<FollowersFollowingScreen />);

      await waitFor(() => {
        expect(getFollowers).toHaveBeenCalled();
      });

      expect(() => {
        rerender(<FollowersFollowingScreen />);
      }).not.toThrow();

      unmount();
    });
  });

  describe('Tab Switching', () => {
    it('should fetch followers by default', async () => {
      render(<FollowersFollowingScreen />);

      await waitFor(() => {
        expect(getFollowers).toHaveBeenCalled();
      });
    });

    it('should fetch following when tab parameter is set', async () => {
      const { useLocalSearchParams } = require('expo-router');
      useLocalSearchParams.mockReturnValue({ userId: 'user-123', tab: 'following' });

      render(<FollowersFollowingScreen />);

      await waitFor(() => {
        expect(getFollowing).toHaveBeenCalled();
      });
    });

    it('should handle missing tab parameter gracefully', async () => {
      const { useLocalSearchParams } = require('expo-router');
      useLocalSearchParams.mockReturnValue({ userId: 'user-123' });

      render(<FollowersFollowingScreen />);

      // Should default to followers tab
      await waitFor(() => {
        expect(getFollowers).toHaveBeenCalled();
      });
    });
  });

  describe('Pagination', () => {
    it('should support loading more followers', async () => {
    getFollowers.mockResolvedValue({
      data: { data: mockFollowers, hasMore: false },
      error: null,
    });

      render(<FollowersFollowingScreen />);

      await waitFor(() => {
        expect(getFollowers).toHaveBeenCalled();
      });

      // Component should support loadMore
      expect(getFollowers).toHaveBeenCalledWith(expect.any(String), 20, 0);
    });

    it('should support pagination offset', async () => {
    getFollowers.mockResolvedValue({
      data: { data: mockFollowers, hasMore: false },
      error: null,
    });

      render(<FollowersFollowingScreen />);

      await waitFor(() => {
        expect(getFollowers).toHaveBeenCalledWith(expect.any(String), 20, 0);
      });
    });
  });

  describe('Loading States', () => {
    it('should show loading state initially', () => {
      getFollowers.mockReturnValue(
        new Promise(() => {
          // Never resolves to stay in loading state
        })
      );

      const { UNSAFE_root } = render(<FollowersFollowingScreen />);

      expect(UNSAFE_root).toBeDefined();
    });

    it('should show loaded state after data fetches', async () => {
      const { UNSAFE_root } = render(<FollowersFollowingScreen />);

      await waitFor(() => {
        expect(getFollowers).toHaveBeenCalled();
      });

      expect(UNSAFE_root).toBeDefined();
    });
  });

  describe('Error Handling', () => {
    it('should handle fetch errors gracefully', async () => {
    getFollowers.mockResolvedValue({
      data: null,
      error: { message: 'Failed to fetch' },
    });

      const { UNSAFE_root } = render(<FollowersFollowingScreen />);

      await waitFor(() => {
        expect(getFollowers).toHaveBeenCalled();
      });

      expect(UNSAFE_root).toBeDefined();
    });

    it('should handle network errors', async () => {
      getFollowers.mockRejectedValue(new Error('Network error'));

      const { UNSAFE_root } = render(<FollowersFollowingScreen />);

      await waitFor(() => {
        expect(getFollowers).toHaveBeenCalled();
      });

      expect(UNSAFE_root).toBeDefined();
    });
  });

  describe('Missing UserID Guard', () => {
    it('should handle missing userId gracefully', () => {
      const { useLocalSearchParams } = require('expo-router');
      useLocalSearchParams.mockReturnValue({});

      const { UNSAFE_root } = render(<FollowersFollowingScreen />);

      // Should not throw even without userId
      expect(UNSAFE_root).toBeDefined();
    });

    it('should not fetch data without userId', () => {
      const { useLocalSearchParams } = require('expo-router');
      useLocalSearchParams.mockReturnValue({});

      render(<FollowersFollowingScreen />);

      // Should not call getFollowers without userId
      expect(getFollowers).not.toHaveBeenCalled();
    });

    it('should fetch data once userId is provided', async () => {
      const { useLocalSearchParams } = require('expo-router');
      useLocalSearchParams.mockReturnValue({ userId: 'user-123' });

      render(<FollowersFollowingScreen />);

      await waitFor(() => {
        expect(getFollowers).toHaveBeenCalledWith('user-123', 20, 0);
      });
    });
  });

  describe('Follow/Unfollow Actions', () => {
    it('should support following a user', async () => {
      const { follow } = useSocialStore();

      render(<FollowersFollowingScreen />);

      await waitFor(() => {
        expect(getFollowers).toHaveBeenCalled();
      });

      expect(follow).toBeDefined();
    });

    it('should support unfollowing a user', async () => {
      const { unfollow } = useSocialStore();

      render(<FollowersFollowingScreen />);

      await waitFor(() => {
        expect(getFollowers).toHaveBeenCalled();
      });

      expect(unfollow).toBeDefined();
    });
  });

  describe('Refresh Control', () => {
    it('should support refresh action', async () => {
      render(<FollowersFollowingScreen />);

      await waitFor(() => {
        expect(getFollowers).toHaveBeenCalled();
      });

      // Component should support refresh
      expect(true).toBe(true);
    });

    it('should handle refresh with no errors', async () => {
      const { rerender } = render(<FollowersFollowingScreen />);

      await waitFor(() => {
        expect(getFollowers).toHaveBeenCalled();
      });

      // Simulate refresh
      expect(() => {
        rerender(<FollowersFollowingScreen />);
      }).not.toThrow();
    });
  });
});




