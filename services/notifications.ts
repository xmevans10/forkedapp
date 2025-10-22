import { supabase } from './supabase';

export interface Notification {
  id: string;
  user_id: string;
  type: 'follow' | 'like' | 'comment' | 'remix';
  actor_id: string;
  recipe_id?: string;
  comment_id?: string;
  is_read: boolean;
  created_at: string;
  updated_at: string;
  // Joined data
  actor_username?: string;
  actor_display_name?: string;
  actor_avatar_url?: string;
  recipe_title?: string;
}

export interface NotificationInsert {
  user_id: string;
  type: 'follow' | 'like' | 'comment' | 'remix';
  actor_id: string;
  recipe_id?: string;
  comment_id?: string;
}

/**
 * Create a new notification
 */
export async function createNotification(notification: NotificationInsert): Promise<Notification | null> {
  try {
    // Don't create notification if user is acting on their own content
    if (notification.user_id === notification.actor_id) {
      return null;
    }

    const { data, error } = await supabase
      .from('notifications')
      .insert([notification])
      .select(`
        *,
        actor:users!actor_id(username, display_name, avatar_url),
        recipe:recipes!recipe_id(title)
      `)
      .single();

    if (error) {
      console.error('Error creating notification:', error);
      throw new Error(error.message);
    }

    // Transform the response to match our interface
    const transformedNotification: Notification = {
      ...data,
      actor_username: data.actor?.username,
      actor_display_name: data.actor?.display_name,
      actor_avatar_url: data.actor?.avatar_url,
      recipe_title: data.recipe?.title,
    };

    return transformedNotification;
  } catch (error) {
    console.error('createNotification failed:', error);
    return null;
  }
}

/**
 * Get notifications for a user with pagination
 */
export async function getNotifications(
  userId: string,
  limit: number = 20,
  offset: number = 0
): Promise<Notification[]> {
  try {
    const { data, error } = await supabase
      .from('notifications')
      .select(`
        *,
        actor:users!actor_id(username, display_name, avatar_url),
        recipe:recipes!recipe_id(title)
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('Error fetching notifications:', error);
      throw new Error(error.message);
    }

    // Transform the response
    return (data || []).map((notification: any) => ({
      ...notification,
      actor_username: notification.actor?.username,
      actor_display_name: notification.actor?.display_name,
      actor_avatar_url: notification.actor?.avatar_url,
      recipe_title: notification.recipe?.title,
    }));
  } catch (error) {
    console.error('getNotifications failed:', error);
    return [];
  }
}

/**
 * Mark a notification as read
 */
export async function markNotificationAsRead(notificationId: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', notificationId);

    if (error) {
      console.error('Error marking notification as read:', error);
      throw new Error(error.message);
    }

    return true;
  } catch (error) {
    console.error('markNotificationAsRead failed:', error);
    return false;
  }
}

/**
 * Mark all notifications as read for a user
 */
export async function markAllNotificationsAsRead(userId: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', userId)
      .eq('is_read', false);

    if (error) {
      console.error('Error marking all notifications as read:', error);
      throw new Error(error.message);
    }

    return true;
  } catch (error) {
    console.error('markAllNotificationsAsRead failed:', error);
    return false;
  }
}

/**
 * Get unread notification count for a user
 */
export async function getUnreadNotificationCount(userId: string): Promise<number> {
  try {
    const { count, error } = await supabase
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('is_read', false);

    if (error) {
      console.error('Error getting unread notification count:', error);
      throw new Error(error.message);
    }

    return count || 0;
  } catch (error) {
    console.error('getUnreadNotificationCount failed:', error);
    return 0;
  }
}

/**
 * Delete a notification
 */
export async function deleteNotification(notificationId: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('notifications')
      .delete()
      .eq('id', notificationId);

    if (error) {
      console.error('Error deleting notification:', error);
      throw new Error(error.message);
    }

    return true;
  } catch (error) {
    console.error('deleteNotification failed:', error);
    return false;
  }
}