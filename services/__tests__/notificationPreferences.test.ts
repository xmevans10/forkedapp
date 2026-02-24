import { jest } from '@jest/globals';
import { supabase } from '../supabase';

// Import the functions AFTER the mock is set up
import {
  getNotificationPreferences,
  updateNotificationPreferences,
  shouldSendNotification,
} from '../notifications';

describe('Notification Preferences', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (supabase as any).rpc = jest.fn();
    (supabase as any).from = jest.fn();
  });

  describe('getNotificationPreferences', () => {
    it('should return default preferences when no custom preferences exist', async () => {
      (supabase as any).rpc.mockResolvedValueOnce({ data: [], error: null });

      const result = await getNotificationPreferences('user-123');

      expect(result).toEqual({
        push_enabled: true,
        likes_enabled: true,
        comments_enabled: true,
        follows_enabled: true,
        remixes_enabled: true,
        recipe_ready_enabled: true,
        weekly_digest_enabled: false,
      });
    });

    it('should return custom preferences when they exist', async () => {
      const customPrefs = {
        push_enabled: false,
        likes_enabled: false,
        comments_enabled: true,
        follows_enabled: true,
        remixes_enabled: true,
        recipe_ready_enabled: false,
        weekly_digest_enabled: true,
        quiet_hours_start: '22:00',
        quiet_hours_end: '08:00',
      };

      (supabase as any).rpc.mockResolvedValueOnce({ data: [customPrefs], error: null });

      const result = await getNotificationPreferences('user-123');

      expect(result).toEqual(customPrefs);
    });

    it('should handle database errors', async () => {
      (supabase as any).rpc.mockResolvedValueOnce({
        data: null,
        error: new Error('Database error')
      });

      const result = await getNotificationPreferences('user-123');

      expect(result).toBeNull();
    });
  });

  describe('updateNotificationPreferences', () => {
    it('should update preferences successfully', async () => {
      (supabase as any).from.mockReturnValueOnce({
        upsert: jest.fn<any>().mockResolvedValueOnce({ error: null }),
      });

      const result = await updateNotificationPreferences('user-123', {
        push_enabled: false,
        likes_enabled: false,
      });

      expect(result).toBe(true);
    });

    it('should handle update errors', async () => {
      (supabase as any).from.mockReturnValueOnce({
        upsert: jest.fn<any>().mockResolvedValueOnce({
          error: { message: 'Update failed' }
        }),
      });

      const result = await updateNotificationPreferences('user-123', {
        push_enabled: false,
      });

      expect(result).toBe(false);
    });
  });

  describe('shouldSendNotification', () => {
    it('should return true when user has enabled the notification type', async () => {
      (supabase as any).rpc.mockResolvedValueOnce({
        data: true,
        error: null
      });

      const result = await shouldSendNotification('user-123', 'like');

      expect(result).toBe(true);
    });

    it('should return false when user has disabled the notification type', async () => {
      (supabase as any).rpc.mockResolvedValueOnce({
        data: false,
        error: null
      });

      const result = await shouldSendNotification('user-123', 'comment');

      expect(result).toBe(false);
    });

    it('should handle RPC errors', async () => {
      (supabase as any).rpc.mockRejectedValueOnce(new Error('Database error'));

      const result = await shouldSendNotification('user-123', 'like');

      expect(result).toBe(false);
    });
  });
});
