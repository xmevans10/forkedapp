/**
 * Push Notifications Service
 * 
 * TO RE-ENABLE PUSH NOTIFICATIONS:
 * 1. Ensure expo-notifications native module is built in your development build
 * 2. Set ENABLE_PUSH_NOTIFICATIONS=true in constants/config.ts
 * 3. Rebuild your app with: npx expo prebuild && npx expo run:ios (or run:android)
 */

import { Platform } from 'react-native';
import { supabase } from './supabase';
import { FCM_SERVER_KEY, FEATURES } from '@constants/config';
import { logPushNotificationPermission, logPushNotificationDelivery } from '@utils/telemetry';

// Conditionally load expo-notifications to prevent crashes when native module is unavailable
let Notifications: any = null;
let NOTIFICATIONS_AVAILABLE = false;

try {
  Notifications = require('expo-notifications');
  NOTIFICATIONS_AVAILABLE = true;
} catch (error) {
  console.warn('📱 Push notifications unavailable - native module not found. This is expected in dev builds without native modules.');
  NOTIFICATIONS_AVAILABLE = false;
}

export type NotificationPermissionStatus =
  | 'not-determined'
  | 'granted'
  | 'denied'
  | 'provisional';

export type PushNotificationType =
  | 'like'
  | 'comment'
  | 'follow'
  | 'remix'
  | 'recipe_ready'
  | 'weekly_digest';

export interface PushNotificationPayload {
  to: string; // Device token
  title: string;
  body: string;
  data: {
    type: PushNotificationType;
    recipeId?: string;
    userId?: string;
    notificationId: string;
  };
  categoryId?: string;
}

export interface DeviceToken {
  id: string;
  user_id: string;
  token: string;
  platform: 'ios' | 'android';
  created_at: string;
  updated_at: string;
}

// Configure notification handler - only if native module is available
if (NOTIFICATIONS_AVAILABLE && Notifications) {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  } catch (error) {
    console.warn('Failed to set notification handler:', error);
  }
}

/**
 * Request notification permissions from the user
 */
export async function requestNotificationPermissions(): Promise<NotificationPermissionStatus> {
  if (!NOTIFICATIONS_AVAILABLE || !FEATURES.ENABLE_PUSH_NOTIFICATIONS) {
    return 'denied';
  }

  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();

    if (existingStatus === 'granted') {
      return 'granted';
    }

    // Log permission request
    logPushNotificationPermission('requested');

    const { status } = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: true,
        allowSound: true,
        allowCriticalAlerts: false,
        allowProvisional: true,
      },
      android: {},
    });

    const statusTyped = status as NotificationPermissionStatus;

    // Log permission result
    if (statusTyped === 'granted') {
      logPushNotificationPermission('granted');
    } else {
      logPushNotificationPermission('denied');
    }

    return statusTyped;
  } catch (error) {
    console.error('Error requesting notification permissions:', error);
    logPushNotificationPermission('denied');
    return 'denied';
  }
}

/**
 * Get current notification permission status
 */
export async function getNotificationPermissions(): Promise<NotificationPermissionStatus> {
  if (!NOTIFICATIONS_AVAILABLE) {
    return 'denied';
  }

  try {
    const { status } = await Notifications.getPermissionsAsync();
    return status as NotificationPermissionStatus;
  } catch (error) {
    console.error('Error getting notification permissions:', error);
    return 'denied';
  }
}

/**
 * Register for push notifications and get device token
 */
export async function registerForPushNotifications(): Promise<string | null> {
  if (!NOTIFICATIONS_AVAILABLE || !FEATURES.ENABLE_PUSH_NOTIFICATIONS) {
    return null;
  }

  try {
    const permissionStatus = await getNotificationPermissions();

    if (permissionStatus !== 'granted') {
      return null;
    }

    // Get the token that uniquely identifies this device
    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId: process.env.EXPO_PUBLIC_PROJECT_ID || 'your-project-id',
    });

    return tokenData.data;
  } catch (error) {
    console.error('Error registering for push notifications:', error);
    return null;
  }
}

/**
 * Store device token in database
 */
export async function storeDeviceToken(userId: string, token: string): Promise<boolean> {
  if (!FEATURES.ENABLE_PUSH_NOTIFICATIONS) {
    return false;
  }

  try {
    const platform = Platform.OS as 'ios' | 'android';

    const { error } = await supabase
      .from('device_tokens')
      .upsert({
        user_id: userId,
        token,
        platform,
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'user_id,platform'
      });

    if (error) {
      console.error('Error storing device token:', error);
      return false;
    }

    return true;
  } catch (error) {
    console.error('Error in storeDeviceToken:', error);
    return false;
  }
}

/**
 * Remove device token from database
 */
export async function removeDeviceToken(userId: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('device_tokens')
      .delete()
      .eq('user_id', userId);

    if (error) {
      console.error('Error removing device token:', error);
      return false;
    }

    return true;
  } catch (error) {
    console.error('Error in removeDeviceToken:', error);
    return false;
  }
}

/**
 * Send push notification to a specific user
 */
export async function sendPushNotificationToUser(
  userId: string,
  payload: Omit<PushNotificationPayload, 'to'>
): Promise<boolean> {
  if (!FEATURES.ENABLE_PUSH_NOTIFICATIONS) {
    return false;
  }

  try {
    // Determine the channel for Android
    const channelId = Platform.OS === 'android' ? getNotificationChannelForType(payload.data.type) : undefined;

    // Call the Supabase Edge Function to send the notification
    const { data, error } = await supabase.functions.invoke('send-push-notification', {
      body: {
        userId,
        title: payload.title,
        body: payload.body,
        data: payload.data,
        categoryId: payload.categoryId,
        channelId,
      },
    });

    if (error) {
      console.error('Error calling send-push-notification function:', error);
      return false;
    }

    return data.sent > 0;
  } catch (error) {
    console.error('Error sending push notification to user:', error);
    return false;
  }
}

/**
 * Send push notification via FCM/Expo
 */
export async function sendPushNotification(payload: PushNotificationPayload): Promise<boolean> {
  if (!FEATURES.ENABLE_PUSH_NOTIFICATIONS) {
    return false;
  }

  try {
    // For development, use Expo's push service
    // In production, you might want to use FCM directly for better control
    const message = {
      to: payload.to,
      title: payload.title,
      body: payload.body,
      data: payload.data,
      categoryId: payload.categoryId,
      sound: 'default',
      priority: 'default' as const,
    };

    // Using Expo's push service API
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.EXPO_ACCESS_TOKEN || ''}`,
      },
      body: JSON.stringify(message),
    });

    if (!response.ok) {
      console.error('Push notification failed:', response.status, await response.text());
      return false;
    }

    const result = await response.json();
    return true;
  } catch (error) {
    console.error('Error sending push notification:', error);
    return false;
  }
}

/**
 * Schedule a local notification (for testing or local alerts)
 */
export async function scheduleLocalNotification(
  title: string,
  body: string,
  delaySeconds: number = 1
): Promise<string | null> {
  if (!NOTIFICATIONS_AVAILABLE) {
    return null;
  }

  try {
    const identifier = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: 'default',
        priority: 'default' as any,
        categoryIdentifier: 'default',
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: delaySeconds },
    });

    return identifier;
  } catch (error) {
    console.error('Error scheduling local notification:', error);
    return null;
  }
}

/**
 * Cancel a scheduled notification
 * Note: Currently unused but kept for future scheduled notification features
 * (e.g., meal reminders, cooking timers)
 */
export async function cancelScheduledNotification(identifier: string): Promise<void> {
  if (!NOTIFICATIONS_AVAILABLE) {
    return;
  }

  try {
    await Notifications.cancelScheduledNotificationAsync(identifier);
  } catch (error) {
    console.error('Error canceling scheduled notification:', error);
  }
}

/**
 * Cancel all scheduled notifications
 */
export async function cancelAllScheduledNotifications(): Promise<void> {
  if (!NOTIFICATIONS_AVAILABLE) {
    return;
  }

  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch (error) {
    console.error('Error canceling all scheduled notifications:', error);
  }
}

/**
 * Get notification categories for iOS
 */
export function getNotificationCategories(): any[] {
  if (!NOTIFICATIONS_AVAILABLE) {
    return [];
  }

  return [
    {
      identifier: 'social_interaction',
      actions: [
        {
          identifier: 'view',
          buttonTitle: 'View',
          options: {
            opensAppToForeground: true,
          },
        },
        {
          identifier: 'dismiss',
          buttonTitle: 'Dismiss',
          options: {
            isDestructive: false,
            opensAppToForeground: false,
          },
        },
      ],
      options: {
        showTitle: true,
        showSubtitle: false,
      },
    },
    {
      identifier: 'recipe_ready',
      actions: [
        {
          identifier: 'view',
          buttonTitle: 'View Recipe',
          options: {
            opensAppToForeground: true,
          },
        },
      ],
      options: {
        showTitle: true,
        showSubtitle: true,
      },
    },
    {
      identifier: 'weekly_digest',
      actions: [
        {
          identifier: 'view',
          buttonTitle: 'View Summary',
          options: {
            opensAppToForeground: true,
          },
        },
      ],
      options: {
        showTitle: true,
        showSubtitle: false,
      },
    },
  ];
}

/**
 * Get notification channel configuration for Android
 */
export function getNotificationChannels(): any[] {
  if (!NOTIFICATIONS_AVAILABLE) {
    return [];
  }

  return [
    {
      id: 'default',
      name: 'Default',
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#F9F8F6',
      description: 'Default notifications',
      sound: 'default',
      showBadge: true,
      bypassDnd: false,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      audioAttributes: {
        usage: Notifications.AndroidAudioUsage.NOTIFICATION,
        contentType: Notifications.AndroidAudioContentType.SONIFICATION,
        flags: 0,
      },
      enableLights: true,
      enableVibrate: true,
    },
    {
      id: 'social',
      name: 'Social Interactions',
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 150, 150, 150],
      lightColor: '#F9F8F6',
      description: 'Likes, comments, follows, and remixes',
      sound: 'default',
      showBadge: true,
      bypassDnd: false,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      audioAttributes: {
        usage: Notifications.AndroidAudioUsage.NOTIFICATION,
        contentType: Notifications.AndroidAudioContentType.SONIFICATION,
        flags: 0,
      },
      enableLights: true,
      enableVibrate: true,
    },
    {
      id: 'recipe_ready',
      name: 'Recipe Ready',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 300, 200, 300],
      lightColor: '#4CAF50',
      description: 'When AI-generated recipes are complete',
      sound: 'default',
      showBadge: true,
      bypassDnd: true,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      audioAttributes: {
        usage: Notifications.AndroidAudioUsage.NOTIFICATION,
        contentType: Notifications.AndroidAudioContentType.SONIFICATION,
        flags: 0,
      },
      enableLights: true,
      enableVibrate: true,
    },
    {
      id: 'weekly_digest',
      name: 'Weekly Digest',
      importance: Notifications.AndroidImportance.LOW,
      vibrationPattern: [0, 100],
      lightColor: '#2196F3',
      description: 'Weekly summary of your activity',
      sound: 'default',
      showBadge: true,
      bypassDnd: false,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      audioAttributes: {
        usage: Notifications.AndroidAudioUsage.NOTIFICATION,
        contentType: Notifications.AndroidAudioContentType.SONIFICATION,
        flags: 0,
      },
      enableLights: true,
      enableVibrate: true,
    },
  ];
}

/**
 * Get the appropriate category/channel for a notification type
 */
export function getNotificationCategoryForType(type: PushNotificationType): string {
  switch (type) {
    case 'like':
    case 'comment':
    case 'follow':
    case 'remix':
      return 'social_interaction';
    case 'recipe_ready':
      return 'recipe_ready';
    case 'weekly_digest':
      return 'weekly_digest';
    default:
      return 'default';
  }
}

/**
 * Get the appropriate channel for Android notifications
 */
export function getNotificationChannelForType(type: PushNotificationType): string {
  switch (type) {
    case 'like':
    case 'comment':
    case 'follow':
    case 'remix':
      return 'social';
    case 'recipe_ready':
      return 'recipe_ready';
    case 'weekly_digest':
      return 'weekly_digest';
    default:
      return 'default';
  }
}

/**
 * Initialize push notifications (call this on app startup)
 */
export async function initializePushNotifications(): Promise<void> {
  if (!NOTIFICATIONS_AVAILABLE || !FEATURES.ENABLE_PUSH_NOTIFICATIONS) {
    console.log('📱 Push notifications disabled (native module unavailable or feature flag off)');
    return;
  }

  try {
    // Set notification categories for iOS
    if (Platform.OS === 'ios') {
      const categories = getNotificationCategories();
      for (const category of categories) {
        try {
          await Notifications.setNotificationCategoryAsync(category.identifier, category.actions);
        } catch (error) {
          console.warn(`Failed to set notification category ${category.identifier}:`, error);
        }
      }
    }

    // Set notification channels for Android
    if (Platform.OS === 'android') {
      const channels = getNotificationChannels();
      for (const channel of channels) {
        try {
          await Notifications.setNotificationChannelAsync(channel.id, {
            name: channel.name,
            importance: channel.importance,
            vibrationPattern: channel.vibrationPattern,
            lightColor: channel.lightColor,
          });
        } catch (error) {
          console.warn(`Failed to set notification channel ${channel.id}:`, error);
        }
      }
    }

  } catch (error) {
    console.error('Error initializing push notifications:', error);
  }
}
