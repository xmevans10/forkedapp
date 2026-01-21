import { jest } from '@jest/globals';

// Mock the dependencies - must be before imports
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
  setNotificationHandler: jest.fn(),
  setNotificationCategoryAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  cancelAllScheduledNotificationsAsync: jest.fn(),
  AndroidImportance: {
    DEFAULT: 3,
    HIGH: 4,
    LOW: 2,
  },
  AndroidNotificationVisibility: {
    PUBLIC: 1,
  },
  AndroidAudioUsage: {
    NOTIFICATION: 5,
  },
  AndroidAudioContentType: {
    SONIFICATION: 4,
  },
  SchedulableTriggerInputTypes: {
    TIME_INTERVAL: 'timeInterval',
  },
}));

import * as Notifications from 'expo-notifications';
import { PermissionStatus } from 'expo-modules-core';
jest.mock('react-native', () => ({
  Platform: {
    OS: 'ios',
  },
}));
// Mock supabase - use ../supabase since we're in __tests__ directory
jest.mock('../supabase', () => ({
  supabase: {
    functions: {
      invoke: jest.fn(),
    },
  },
}));
jest.mock('@constants/config', () => ({
  FEATURES: {
    ENABLE_PUSH_NOTIFICATIONS: true,
  },
}));
jest.mock('@utils/telemetry', () => ({
  logPushNotificationPermission: jest.fn(),
  logPushNotificationDelivery: jest.fn(),
}));
jest.mock('@stores/featureFlagStore', () => ({
  useFeatureFlagStore: {
    getState: () => ({
      getFlag: (name: string) => {
        const { FEATURES } = require('@constants/config');
        return FEATURES[name] ?? false;
      },
    }),
  },
}));

// Import after mocking
import { supabase } from '../supabase';
import { FEATURES } from '@constants/config';
import { logPushNotificationPermission } from '@utils/telemetry';
import {
  requestNotificationPermissions,
  registerForPushNotifications,
  sendPushNotificationToUser,
  getNotificationCategoryForType,
  getNotificationChannelForType,
  initializePushNotifications,
} from '../pushNotifications';

const mockSupabase = supabase as jest.Mocked<typeof supabase>;
const mockLogPermission = logPushNotificationPermission as jest.MockedFunction<typeof logPushNotificationPermission>;

const createPermissionStatus = (status: PermissionStatus): Notifications.NotificationPermissionsStatus => ({
  status,
  granted: status === PermissionStatus.GRANTED,
  canAskAgain: status !== PermissionStatus.DENIED,
  expires: 'never',
});

const createNotificationCategory = (identifier: string): Notifications.NotificationCategory => ({
  identifier,
  actions: [],
});

const createNotificationChannel = (id: string): Notifications.NotificationChannel => ({
  id,
  name: 'Test Channel',
  importance: Notifications.AndroidImportance.DEFAULT,
  bypassDnd: false,
  description: null,
  groupId: null,
  lightColor: '#ffffff',
  lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  showBadge: true,
  sound: null,
  audioAttributes: {
    usage: Notifications.AndroidAudioUsage.NOTIFICATION,
    contentType: Notifications.AndroidAudioContentType.SONIFICATION,
    flags: {
      enforceAudibility: false,
      requestHardwareAudioVideoSynchronization: false,
    },
  },
  vibrationPattern: null,
  enableLights: false,
  enableVibrate: false,
});

describe('Push Notifications Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('requestNotificationPermissions', () => {
    it('should return denied when push notifications are disabled', async () => {
      // Temporarily disable push notifications
      (FEATURES as any).ENABLE_PUSH_NOTIFICATIONS = false;

      const result = await requestNotificationPermissions();

      expect(result).toBe('denied');
      expect(mockLogPermission).not.toHaveBeenCalled();

      // Restore
      (FEATURES as any).ENABLE_PUSH_NOTIFICATIONS = true;
    });

    it('should return granted when permissions are already granted', async () => {
      const mockGetPermissions = Notifications.getPermissionsAsync as jest.MockedFunction<
        typeof Notifications.getPermissionsAsync
      >;
      mockGetPermissions.mockResolvedValue(createPermissionStatus(PermissionStatus.GRANTED));

      const result = await requestNotificationPermissions();

      expect(result).toBe('granted');
      expect(mockLogPermission).not.toHaveBeenCalled();
    });

    it('should request permissions and log results', async () => {
      const mockGetPermissions = Notifications.getPermissionsAsync as jest.MockedFunction<
        typeof Notifications.getPermissionsAsync
      >;
      const mockRequestPermissions = Notifications.requestPermissionsAsync as jest.MockedFunction<
        typeof Notifications.requestPermissionsAsync
      >;

      mockGetPermissions.mockResolvedValue(createPermissionStatus(PermissionStatus.DENIED));
      mockRequestPermissions.mockResolvedValue(createPermissionStatus(PermissionStatus.GRANTED));

      const result = await requestNotificationPermissions();

      expect(result).toBe('granted');
      expect(mockLogPermission).toHaveBeenCalledWith('requested');
      expect(mockLogPermission).toHaveBeenCalledWith('granted');
      expect(mockRequestPermissions).toHaveBeenCalledWith({
        ios: {
          allowAlert: true,
          allowBadge: true,
          allowSound: true,
          allowCriticalAlerts: false,
          allowProvisional: true,
        },
        android: {},
      });
    });

    it('should handle permission denial', async () => {
      const mockGetPermissions = Notifications.getPermissionsAsync as jest.MockedFunction<
        typeof Notifications.getPermissionsAsync
      >;
      const mockRequestPermissions = Notifications.requestPermissionsAsync as jest.MockedFunction<
        typeof Notifications.requestPermissionsAsync
      >;

      mockGetPermissions.mockResolvedValue(createPermissionStatus(PermissionStatus.DENIED));
      mockRequestPermissions.mockResolvedValue(createPermissionStatus(PermissionStatus.DENIED));

      const result = await requestNotificationPermissions();

      expect(result).toBe('denied');
      expect(mockLogPermission).toHaveBeenCalledWith('requested');
      expect(mockLogPermission).toHaveBeenCalledWith('denied');
    });

    it('should handle errors gracefully', async () => {
      const mockGetPermissions = Notifications.getPermissionsAsync as jest.MockedFunction<
        typeof Notifications.getPermissionsAsync
      >;
      mockGetPermissions.mockRejectedValue(new Error('Permission error'));

      const result = await requestNotificationPermissions();

      expect(result).toBe('denied');
      expect(mockLogPermission).toHaveBeenCalledWith('denied');
    });
  });

  describe('registerForPushNotifications', () => {
    it('should return null when permissions are denied', async () => {
      const mockGetPermissions = Notifications.getPermissionsAsync as jest.MockedFunction<
        typeof Notifications.getPermissionsAsync
      >;
      mockGetPermissions.mockResolvedValue(createPermissionStatus(PermissionStatus.DENIED));

      const result = await registerForPushNotifications();

      expect(result).toBeNull();
    });

    it('should return token when permissions are granted', async () => {
      const mockGetPermissions = Notifications.getPermissionsAsync as jest.MockedFunction<
        typeof Notifications.getPermissionsAsync
      >;
      const mockGetExpoPushToken = Notifications.getExpoPushTokenAsync as jest.MockedFunction<
        typeof Notifications.getExpoPushTokenAsync
      >;

      mockGetPermissions.mockResolvedValue(createPermissionStatus(PermissionStatus.GRANTED));
      mockGetExpoPushToken.mockResolvedValue({ data: 'test-token', type: 'expo' });

      const result = await registerForPushNotifications();

      expect(result).toBe('test-token');
      expect(mockGetExpoPushToken).toHaveBeenCalledWith({
        projectId: 'your-project-id', // Default value from implementation
      });
    });
  });

  describe('sendPushNotificationToUser', () => {
    it('should return false when push notifications are disabled', async () => {
      (FEATURES as any).ENABLE_PUSH_NOTIFICATIONS = false;

      const result = await sendPushNotificationToUser('user-id', {
        title: 'Test',
        body: 'Test body',
        data: { type: 'like', notificationId: 'notif-test-1' },
      });

      expect(result).toBe(false);
      expect(mockSupabase.functions.invoke).not.toHaveBeenCalled();

      // Restore
      (FEATURES as any).ENABLE_PUSH_NOTIFICATIONS = true;
    });

    it('should call the edge function with correct payload', async () => {
      mockSupabase.functions.invoke.mockResolvedValue({
        data: { sent: 1 },
        error: null,
      });

      const result = await sendPushNotificationToUser('user-id', {
        title: 'New Like',
        body: 'Someone liked your recipe',
        data: { type: 'like', recipeId: 'recipe-123', notificationId: 'notif-test-2' },
        categoryId: 'social_interaction',
      });

      expect(result).toBe(true);
      expect(mockSupabase.functions.invoke).toHaveBeenCalledWith('send-push-notification', {
        body: {
          userId: 'user-id',
          title: 'New Like',
          body: 'Someone liked your recipe',
          data: { type: 'like', recipeId: 'recipe-123', notificationId: 'notif-test-2' },
          categoryId: 'social_interaction',
          channelId: undefined, // Only set for Android, undefined in Node.js test environment
        },
      });
    });

    it('should handle edge function errors', async () => {
      mockSupabase.functions.invoke.mockResolvedValue({
        data: null,
        error: { message: 'Function error' },
      });

      const result = await sendPushNotificationToUser('user-id', {
        title: 'Test',
        body: 'Test body',
        data: { type: 'like', notificationId: 'notif-test-3' },
      });

      expect(result).toBe(false);
    });
  });

  describe('getNotificationCategoryForType', () => {
    it('should return correct categories for different notification types', () => {
      expect(getNotificationCategoryForType('like')).toBe('social_interaction');
      expect(getNotificationCategoryForType('comment')).toBe('social_interaction');
      expect(getNotificationCategoryForType('follow')).toBe('social_interaction');
      expect(getNotificationCategoryForType('remix')).toBe('social_interaction');
      expect(getNotificationCategoryForType('recipe_ready')).toBe('recipe_ready');
      expect(getNotificationCategoryForType('weekly_digest')).toBe('weekly_digest');
    });
  });

  describe('getNotificationChannelForType', () => {
    it('should return correct channels for different notification types', () => {
      expect(getNotificationChannelForType('like')).toBe('social');
      expect(getNotificationChannelForType('comment')).toBe('social');
      expect(getNotificationChannelForType('follow')).toBe('social');
      expect(getNotificationChannelForType('remix')).toBe('social');
      expect(getNotificationChannelForType('recipe_ready')).toBe('recipe_ready');
      expect(getNotificationChannelForType('weekly_digest')).toBe('weekly_digest');
    });
  });

  describe('initializePushNotifications', () => {
    it('should set up notification categories and channels', async () => {
      const mockSetCategory = Notifications.setNotificationCategoryAsync as jest.MockedFunction<
        typeof Notifications.setNotificationCategoryAsync
      >;
      const mockSetChannel = Notifications.setNotificationChannelAsync as jest.MockedFunction<
        typeof Notifications.setNotificationChannelAsync
      >;

      mockSetCategory.mockResolvedValue(createNotificationCategory('social_interaction'));
      mockSetChannel.mockResolvedValue(createNotificationChannel('default'));

      // Mock Platform.OS to test both iOS and Android paths
      const Platform = require('react-native').Platform;
      const originalOS = Platform.OS;
      
      // Test iOS path
      Platform.OS = 'ios';
      await initializePushNotifications();
      expect(mockSetCategory).toHaveBeenCalledTimes(3); // social_interaction, recipe_ready, weekly_digest

      // Reset and test Android path
      mockSetCategory.mockClear();
      Platform.OS = 'android';
      await initializePushNotifications();
      expect(mockSetChannel).toHaveBeenCalledTimes(4); // default, social, recipe_ready, weekly_digest

      // Restore original Platform.OS
      Platform.OS = originalOS;
    });
  });
});
