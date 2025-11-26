import { create } from 'zustand';
import {
  getNotifications,
  markNotificationAsRead as markAsRead,
  markAllNotificationsAsRead as markAllAsRead,
  getUnreadNotificationCount,
  deleteNotification,
  clearAllNotifications,
  type Notification as NotificationWithDetails
} from '@services/notifications';
import { useAuthStore } from './authStore';

interface NotificationState {
  notifications: NotificationWithDetails[];
  unreadCount: number;
  isLoading: boolean;
  hasMore: boolean;
  error: string | null;
}

interface NotificationActions {
  fetchNotifications: (refresh?: boolean) => Promise<void>;
  markAsRead: (notificationId: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (notificationId: string) => Promise<void>;
  clearNotifications: () => Promise<void>;
  refreshUnreadCount: () => Promise<void>;
  clearError: () => void;
}

type NotificationStore = NotificationState & NotificationActions;

const NOTIFICATIONS_PER_PAGE = 20;

export const useNotificationStore = create<NotificationStore>((set, get) => ({
  // Initial state
  notifications: [],
  unreadCount: 0,
  isLoading: false,
  hasMore: true,
  error: null,

  // Actions
  fetchNotifications: async (refresh = false) => {
    const { user } = useAuthStore.getState();
    if (!user) {
      set({ error: 'User not authenticated' });
      return;
    }

    set({ isLoading: true, error: null });

    try {
      const currentNotifications = get().notifications;
      const offset = refresh ? 0 : currentNotifications.length;

      const newNotifications = await getNotifications(
        user.id,
        NOTIFICATIONS_PER_PAGE,
        offset
      );

      const hasMore = newNotifications.length === NOTIFICATIONS_PER_PAGE;

      set({
        notifications: refresh ? newNotifications : [...currentNotifications, ...newNotifications],
        hasMore,
        isLoading: false,
      });
    } catch (error: any) {
      console.error('Error fetching notifications:', error);
      // If function doesn't exist yet (migration not applied), show empty state
      if (error?.message?.includes('PGRST202') || error?.message?.includes('get_notifications')) {
        set({
          notifications: [],
          hasMore: false,
          isLoading: false,
          error: null,
        });
        return;
      }
      set({ error: 'Failed to fetch notifications', isLoading: false });
    }
  },

  markAsRead: async (notificationId: string) => {
    try {
      await markAsRead(notificationId);

      // Update local state
      set((state) => ({
        notifications: state.notifications.map((notification) =>
          notification.id === notificationId
            ? { ...notification, is_read: true }
            : notification
        ),
        unreadCount: Math.max(0, state.unreadCount - 1),
      }));
    } catch (error) {
      console.error('Error marking notification as read:', error);
      set({ error: 'Failed to mark notification as read' });
    }
  },

  markAllAsRead: async () => {
    const { user } = useAuthStore.getState();
    if (!user) {
      set({ error: 'User not authenticated' });
      return;
    }

    try {
      await markAllAsRead(user.id);

      // Update local state
      set((state) => ({
        notifications: state.notifications.map((notification) => ({
          ...notification,
          is_read: true,
        })),
        unreadCount: 0,
      }));
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      set({ error: 'Failed to mark all notifications as read' });
    }
  },

  deleteNotification: async (notificationId: string) => {
    try {
      await deleteNotification(notificationId);

      // Update local state
      set((state) => {
        const notification = state.notifications.find(n => n.id === notificationId);
        const wasUnread = notification && !notification.is_read;

        return {
          notifications: state.notifications.filter(n => n.id !== notificationId),
          unreadCount: wasUnread ? Math.max(0, state.unreadCount - 1) : state.unreadCount,
        };
      });
    } catch (error) {
      console.error('Error deleting notification:', error);
      set({ error: 'Failed to delete notification' });
    }
  },

  clearNotifications: async () => {
    const { user } = useAuthStore.getState();
    if (!user) {
      set({ error: 'User not authenticated' });
      return;
    }

    try {
      await clearAllNotifications(user.id);

      // Update local state - clear all notifications and reset unread count
      set({
        notifications: [],
        unreadCount: 0,
        hasMore: false,
      });
    } catch (error) {
      console.error('Error clearing all notifications:', error);
      set({ error: 'Failed to clear all notifications' });
    }
  },

  refreshUnreadCount: async () => {
    const { user } = useAuthStore.getState();
    if (!user) {
      return;
    }

    try {
      const count = await getUnreadNotificationCount(user.id);
      set({ unreadCount: count });
    } catch (error: any) {
      console.error('Error refreshing unread count:', error);
      // If function doesn't exist yet (migration not applied), set count to 0
      if (error?.message?.includes('PGRST202') || error?.message?.includes('get_notifications')) {
        set({ unreadCount: 0 });
      }
    }
  },

  clearError: () => {
    set({ error: null });
  },
}));
