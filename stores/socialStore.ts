import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as socialService from '@services/social';

interface SocialState {
  // Follow state
  followingIds: string[]; // IDs of users current user follows
  isLoadingFollow: Record<string, boolean>; // Track loading state per user
  
  // Actions
  loadFollowing: (userId: string) => Promise<void>;
  follow: (userId: string) => Promise<void>;
  unfollow: (userId: string) => Promise<void>;
  isFollowingUser: (userId: string) => boolean;
  clearSocialData: () => void;
}

export const useSocialStore = create<SocialState>()(
  persist(
    (set, get) => ({
      // Initial state
      followingIds: [],
      isLoadingFollow: {},

      // Load all following IDs for a user
      loadFollowing: async (userId: string) => {
        try {
          // Get all following (paginate if needed)
          const limit = 1000; // Get all at once for now
          const { data, error } = await socialService.getFollowing(userId, limit, 0);

          if (error) {
            console.error('Error loading following:', error);
            return;
          }

          if (data && data.data) {
            // Extract user IDs from the response
            const followingIds = data.data.map((item: any) => item.following_id);
            set({ followingIds });
          }
        } catch (error) {
          console.error('Load following error:', error);
        }
      },

      // Follow a user
      follow: async (userId: string) => {
        // Optimistic update
        const currentIds = get().followingIds;
        set({
          followingIds: [...currentIds, userId],
          isLoadingFollow: { ...get().isLoadingFollow, [userId]: true },
        });

        try {
          const { error } = await socialService.followUser(userId);

          if (error) {
            // Rollback on error
            set({
              followingIds: currentIds,
              isLoadingFollow: { ...get().isLoadingFollow, [userId]: false },
            });
            throw error;
          }

          set({
            isLoadingFollow: { ...get().isLoadingFollow, [userId]: false },
          });
        } catch (error) {
          console.error('Follow error:', error);
          set({
            isLoadingFollow: { ...get().isLoadingFollow, [userId]: false },
          });
          throw error;
        }
      },

      // Unfollow a user
      unfollow: async (userId: string) => {
        // Optimistic update
        const currentIds = get().followingIds;
        set({
          followingIds: currentIds.filter(id => id !== userId),
          isLoadingFollow: { ...get().isLoadingFollow, [userId]: true },
        });

        try {
          const { error } = await socialService.unfollowUser(userId);

          if (error) {
            // Rollback on error
            set({
              followingIds: currentIds,
              isLoadingFollow: { ...get().isLoadingFollow, [userId]: false },
            });
            throw error;
          }

          set({
            isLoadingFollow: { ...get().isLoadingFollow, [userId]: false },
          });
        } catch (error) {
          console.error('Unfollow error:', error);
          set({
            isLoadingFollow: { ...get().isLoadingFollow, [userId]: false },
          });
          throw error;
        }
      },

      // Check if following a user
      isFollowingUser: (userId: string) => {
        return get().followingIds.includes(userId);
      },

      // Clear all social data (for logout)
      clearSocialData: () => {
        set({ followingIds: [], isLoadingFollow: {} });
      },
    }),
    {
      name: 'social-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);

