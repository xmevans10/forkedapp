import { supabase } from './supabase';
import { sendPushNotificationToUser, getNotificationCategoryForType, type PushNotificationType } from './pushNotifications';
import { useFeatureFlagStore } from '@stores/featureFlagStore';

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

export interface NotificationPreferences {
  push_enabled: boolean;
  likes_enabled: boolean;
  comments_enabled: boolean;
  follows_enabled: boolean;
  remixes_enabled: boolean;
  recipe_ready_enabled: boolean;
  weekly_digest_enabled: boolean;
  quiet_hours_start?: string; // HH:MM format
  quiet_hours_end?: string; // HH:MM format
}

export interface NotificationPreferencesUpdate {
  push_enabled?: boolean;
  likes_enabled?: boolean;
  comments_enabled?: boolean;
  follows_enabled?: boolean;
  remixes_enabled?: boolean;
  recipe_ready_enabled?: boolean;
  weekly_digest_enabled?: boolean;
  quiet_hours_start?: string | null;
  quiet_hours_end?: string | null;
}

/**
 * Generate push notification payload from a notification
 */
export function generatePushNotificationPayload(notification: Notification): { title: string; body: string; data: any; categoryId?: string } | null {
  const actorName = notification.actor_display_name || notification.actor_username || 'Someone';

  switch (notification.type) {
    case 'follow':
      return {
        title: 'New Follower',
        body: `${actorName} started following you`,
        data: {
          type: 'follow' as PushNotificationType,
          userId: notification.actor_id,
          notificationId: notification.id,
        },
        categoryId: getNotificationCategoryForType('follow'),
      };

    case 'like':
      return {
        title: 'Recipe Liked',
        body: `${actorName} liked your ${notification.recipe_title ? `"${notification.recipe_title}"` : 'recipe'}`,
        data: {
          type: 'like' as PushNotificationType,
          recipeId: notification.recipe_id,
          userId: notification.actor_id,
          notificationId: notification.id,
        },
        categoryId: getNotificationCategoryForType('like'),
      };

    case 'comment':
      return {
        title: 'New Comment',
        body: `${actorName} commented on your ${notification.recipe_title ? `"${notification.recipe_title}"` : 'recipe'}`,
        data: {
          type: 'comment' as PushNotificationType,
          recipeId: notification.recipe_id,
          userId: notification.actor_id,
          notificationId: notification.id,
        },
        categoryId: getNotificationCategoryForType('comment'),
      };

    case 'remix':
      return {
        title: 'Recipe Remixed',
        body: `${actorName} remixed your ${notification.recipe_title ? `"${notification.recipe_title}"` : 'recipe'}`,
        data: {
          type: 'remix' as PushNotificationType,
          recipeId: notification.recipe_id,
          userId: notification.actor_id,
          notificationId: notification.id,
        },
        categoryId: getNotificationCategoryForType('remix'),
      };

    default:
      return null;
  }
}

/**
 * Create a new notification using secure RPC
 */
export async function createNotification(notification: NotificationInsert): Promise<Notification | null> {
  try {
    // Don't create notification if user is acting on their own content
    if (notification.user_id === notification.actor_id) {
      return null;
    }

    // Call the secure RPC function
    const { data, error } = await supabase
      .rpc('create_notification_secure', {
        p_user_id: notification.user_id,
        p_type: notification.type,
        p_actor_id: notification.actor_id,
        p_recipe_id: notification.recipe_id,
        p_comment_id: notification.comment_id,
      });

    if (error) {
      console.error('Error creating notification:', error);
      throw new Error(error.message);
    }

    if (!data) {
      // RPC returned null (likely self-action filtered out)
      return null;
    }

    // Transform the RPC response to match our Notification interface
    const transformedNotification: Notification = {
      id: data.id,
      user_id: data.user_id,
      type: data.type,
      actor_id: data.actor_id,
      recipe_id: data.recipe_id,
      comment_id: data.comment_id,
      is_read: data.is_read,
      created_at: data.created_at,
      updated_at: data.updated_at,
      actor_username: data.actor_username,
      actor_display_name: data.actor_display_name,
      actor_avatar_url: data.actor_avatar_url,
      recipe_title: data.recipe_title,
    };

    // Send push notification if enabled
    if (useFeatureFlagStore.getState().getFlag('ENABLE_PUSH_NOTIFICATIONS')) {
      try {
        // Check if user should receive this type of notification
        const shouldSend = await shouldSendNotification(notification.user_id, notification.type);
        if (shouldSend) {
          // Generate push notification payload
          const pushPayload = generatePushNotificationPayload(transformedNotification);
          if (pushPayload) {
            // Send push notification asynchronously (don't block the response)
            sendPushNotificationToUser(notification.user_id, pushPayload).catch(error => {
              console.error('Error sending push notification:', error);
            });
          }
        }
      } catch (pushError) {
        // Don't fail the notification creation if push fails
        console.error('Error in push notification logic:', pushError);
      }
    }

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
      .rpc('get_notifications', {
        p_user_id: userId,
        p_limit: limit,
        p_offset: offset
      });

    if (error) {
      console.error('Error fetching notifications:', error);
      throw new Error(error.message);
    }

    // Transform the response
    // The RPC returns flat structure with joined fields
    return (data || []).map((notification: any) => ({
      id: notification.id,
      user_id: notification.user_id,
      actor_id: notification.actor_id,
      type: notification.type,
      recipe_id: notification.recipe_id,
      comment_id: notification.comment_id,
      is_read: notification.is_read,
      created_at: notification.created_at,
      updated_at: notification.updated_at,
      actor_username: notification.actor_username,
      actor_display_name: notification.actor_display_name,
      actor_avatar_url: notification.actor_avatar_url,
      recipe_title: notification.recipe_title,
      // Add nested objects for compatibility if needed by UI components
      actor: {
        username: notification.actor_username,
        display_name: notification.actor_display_name,
        avatar_url: notification.actor_avatar_url
      },
      recipe: notification.recipe_title ? {
        title: notification.recipe_title
      } : undefined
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

/**
 * Clear all notifications for a user
 */
export async function clearAllNotifications(userId: string): Promise<number> {
  try {
    // For now, use direct delete until the RPC function is deployed
    const { error } = await supabase
      .from('notifications')
      .delete()
      .eq('user_id', userId);

    if (error) {
      console.error('Error clearing all notifications:', error);
      throw new Error(error.message);
    }

    // Get count of deleted rows (approximate)
    return 0; // We'll return 0 for now since we can't easily get the count
  } catch (error) {
    console.error('clearAllNotifications failed:', error);
    return 0;
  }
}

/**
 * Get notification preferences for a user
 */
export async function getNotificationPreferences(userId: string): Promise<NotificationPreferences | null> {
  try {
    // First try the RPC function if it exists
    const { data, error } = await supabase
      .rpc('get_notification_preferences', { p_user_id: userId })
      .catch(() => {
        // If RPC fails, fall back to direct table query
        return supabase
          .from('notification_preferences')
          .select('*')
          .eq('user_id', userId)
          .single();
      });

    if (error) {
      console.error('Error getting notification preferences:', error);
      return null;
    }

    if (!data || (Array.isArray(data) && data.length === 0)) {
      // Return defaults if no preferences set
      return {
        push_enabled: true,
        likes_enabled: true,
        comments_enabled: true,
        follows_enabled: true,
        remixes_enabled: true,
        recipe_ready_enabled: true,
        weekly_digest_enabled: false,
      };
    }

    // Handle both RPC return format (array) and direct query format (object)
    const preferences = Array.isArray(data) ? data[0] : data;

    return {
      push_enabled: preferences?.push_enabled ?? true,
      likes_enabled: preferences?.likes_enabled ?? true,
      comments_enabled: preferences?.comments_enabled ?? true,
      follows_enabled: preferences?.follows_enabled ?? true,
      remixes_enabled: preferences?.remixes_enabled ?? true,
      recipe_ready_enabled: preferences?.recipe_ready_enabled ?? true,
      weekly_digest_enabled: preferences?.weekly_digest_enabled ?? false,
      quiet_hours_start: preferences?.quiet_hours_start,
      quiet_hours_end: preferences?.quiet_hours_end,
    };
  } catch (error) {
    console.error('getNotificationPreferences failed:', error);
    return null;
  }
}

/**
 * Update notification preferences for a user
 */
export async function updateNotificationPreferences(
  userId: string,
  preferences: NotificationPreferencesUpdate
): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('notification_preferences')
      .upsert({
        user_id: userId,
        ...preferences,
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'user_id'
      });

    if (error) {
      console.error('Error updating notification preferences:', error);
      throw new Error(error.message);
    }

    return true;
  } catch (error) {
    console.error('updateNotificationPreferences failed:', error);
    return false;
  }
}

/**
 * Check if user should receive notification of specific type
 */
export async function shouldSendNotification(
  userId: string,
  notificationType: 'follow' | 'like' | 'comment' | 'remix' | 'recipe_ready' | 'weekly_digest'
): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .rpc('should_send_notification', {
        p_user_id: userId,
        p_notification_type: notificationType
      });

    if (error) {
      console.error('Error checking if should send notification:', error);
      return false;
    }

    return data || false;
  } catch (error) {
    console.error('shouldSendNotification failed:', error);
    return false;
  }
}