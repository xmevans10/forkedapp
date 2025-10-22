import { create } from 'zustand';
import { 
  getNotifications, 
  markAsRead, 
  markAllAsRead, 
  getUnreadNotificationCount, 
  deleteNotification,
  type NotificationWithDetails 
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

      const { data, error } = await getNotifications(
        user.id,
        NOTIFICATIONS_PER_PAGE,
        offset
      );

      if (error) {
        // If function doesn't exist yet (migration not applied), show empty state
        if (error.code === 'PGRST202') {
          console.log('Notifications migration not applied yet, showing empty state');
          set({
            notifications: [],
            hasMore: false,
            isLoading: false,
            error: null,
          });
          return;
        }
        set({ error: 'Failed to fetch notifications' });
        return;
      }

      const newNotifications = data || [];
      const hasMore = newNotifications.length === NOTIFICATIONS_PER_PAGE;

      set({
        notifications: refresh ? newNotifications : [...currentNotifications, ...newNotifications],
        hasMore,
        isLoading: false,
      });
    } catch (error) {
      console.error('Error fetching notifications:', error);
      set({ error: 'Failed to fetch notifications', isLoading: false });
    }
  },

  markAsRead: async (notificationId: string) => {
    const { error } = await markAsRead(notificationId);
    
    if (error) {
      set({ error: 'Failed to mark notification as read' });
      return;
    }

    // Update local state
    set((state) => ({
      notifications: state.notifications.map((notification) =>
        notification.id === notificationId
          ? { ...notification, is_read: true }
          : notification
      ),
      unreadCount: Math.max(0, state.unreadCount - 1),
    }));
  },

  markAllAsRead: async () => {
    const { user } = useAuthStore.getState();
    if (!user) {
      set({ error: 'User not authenticated' });
      return;
    }

    const { error } = await markAllAsRead(user.id);
    
    if (error) {
      set({ error: 'Failed to mark all notifications as read' });
      return;
    }

    // Update local state
    set((state) => ({
      notifications: state.notifications.map((notification) => ({
        ...notification,
        is_read: true,
      })),
      unreadCount: 0,
    }));
  },

  deleteNotification: async (notificationId: string) => {
    const { error } = await deleteNotification(notificationId);
    
    if (error) {
      set({ error: 'Failed to delete notification' });
      return;
    }

    // Update local state
    set((state) => {
      const notification = state.notifications.find(n => n.id === notificationId);
      const wasUnread = notification && !notification.is_read;
      
      return {
        notifications: state.notifications.filter(n => n.id !== notificationId),
        unreadCount: wasUnread ? Math.max(0, state.unreadCount - 1) : state.unreadCount,
      };
    });
  },

  refreshUnreadCount: async () => {
    const { user } = useAuthStore.getState();
    if (!user) {
      return;
    }

    try {
      const { data, error } = await getUnreadNotificationCount(user.id);
      
      if (error) {
        // If function doesn't exist yet (migration not applied), set count to 0
        if (error.code === 'PGRST202') {
          console.log('Notifications migration not applied yet, setting unread count to 0');
          set({ unreadCount: 0 });
          return;
        }
        console.error('Error fetching unread count:', error);
        return;
      }

      set({ unreadCount: data || 0 });
    } catch (error) {
      console.error('Error refreshing unread count:', error);
    }
  },

  clearError: () => {
    set({ error: null });
  },
}));
