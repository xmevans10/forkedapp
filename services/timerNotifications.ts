/**
 * Timer Notifications Service
 *
 * Handles scheduling and canceling local notifications for cooking timers.
 * Uses expo-notifications for background alerts when timers complete.
 */

import { Platform } from 'react-native';

// Conditionally load expo-notifications to prevent crashes when native module is unavailable
let Notifications: any = null;
let NOTIFICATIONS_AVAILABLE = false;

try {
  Notifications = require('expo-notifications');
  NOTIFICATIONS_AVAILABLE = true;
} catch (error) {
  console.warn('📱 Timer notifications unavailable - native module not found. This is expected in dev builds without native modules.');
  NOTIFICATIONS_AVAILABLE = false;
}

/**
 * Schedule a local notification for when a timer completes
 */
export async function scheduleTimerNotification(
  timerId: string,
  label: string,
  seconds: number
): Promise<string | null> {
  if (!NOTIFICATIONS_AVAILABLE) {
    console.warn(`Timer notification not scheduled - expo-notifications not available for timer: ${timerId}`);
    return null;
  }

  try {
    const identifier = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Timer Complete',
        body: `${label} is ready!`,
        sound: 'default',
        priority: Platform.OS === 'android' ? Notifications.AndroidNotificationPriority.HIGH : undefined,
        categoryIdentifier: 'recipe_ready',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds,
      },
    });

    console.log(`Timer notification scheduled: ${identifier} for timer ${timerId} (${seconds}s)`);
    return identifier;
  } catch (error) {
    console.error(`Failed to schedule timer notification for ${timerId}:`, error);
    return null;
  }
}

/**
 * Cancel a scheduled timer notification
 */
export async function cancelTimerNotification(notificationId: string): Promise<void> {
  if (!NOTIFICATIONS_AVAILABLE) {
    console.warn(`Timer notification not canceled - expo-notifications not available for notification: ${notificationId}`);
    return;
  }

  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
    console.log(`Timer notification canceled: ${notificationId}`);
  } catch (error) {
    console.error(`Failed to cancel timer notification ${notificationId}:`, error);
  }
}

