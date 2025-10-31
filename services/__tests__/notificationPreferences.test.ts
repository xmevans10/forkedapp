import { jest } from '@jest/globals';

// Mock the supabase client
jest.mock('../supabase', () => ({
  supabase: {
    rpc: jest.fn(),
    from: jest.fn(() => ({
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({ data: null, error: null }),
      upsert: jest.fn().mockResolvedValue({ error: null }),
    })),
  },
}));

import { supabase } from '../supabase';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
  shouldSendNotification,
} from '../notifications';

const mockSupabase = supabase as jest.Mocked<typeof supabase>;

describe('Notification Preferences', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getNotificationPreferences', () => {
    it('should return default preferences when no custom preferences exist', async () => {
      (mockSupabase.rpc as jest.Mock).mockResolvedValue({ data: [], error: null });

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

      (mockSupabase.rpc as jest.Mock).mockResolvedValue({ data: [customPrefs], error: null });

      const result = await getNotificationPreferences('user-123');

      expect(result).toEqual(customPrefs);
    });

    it('should handle database errors', async () => {
      (mockSupabase.rpc as jest.Mock).mockRejectedValue(new Error('Database error'));

      const result = await getNotificationPreferences('user-123');

      expect(result).toBeNull();
    });
  });

  describe('updateNotificationPreferences', () => {
    it('should update preferences successfully', async () => {
      const mockUpsert = jest.fn().mockResolvedValue({ error: null });
      (mockSupabase.from as jest.Mock).mockReturnValue({
        upsert: mockUpsert,
      });

      const result = await updateNotificationPreferences('user-123', {
        push_enabled: false,
        likes_enabled: false,
      });

      expect(result).toBe(true);
      expect(mockUpsert).toHaveBeenCalled();
    });

    it('should handle update errors', async () => {
      const mockUpsert = jest.fn().mockResolvedValue({
        error: { message: 'Update failed' }
      });
      (mockSupabase.from as jest.Mock).mockReturnValue({
        upsert: mockUpsert,
      });

      const result = await updateNotificationPreferences('user-123', {
        push_enabled: false,
      });

      expect(result).toBe(false);
    });
  });

  describe('shouldSendNotification', () => {
    it('should return true when user has enabled the notification type', async () => {
      (mockSupabase.rpc as jest.Mock).mockResolvedValue({ 
        data: true, 
        error: null 
      });

      const result = await shouldSendNotification('user-123', 'like');

      expect(result).toBe(true);
    });

    it('should return false when user has disabled the notification type', async () => {
      (mockSupabase.rpc as jest.Mock).mockResolvedValue({ 
        data: false, 
        error: null 
      });

      const result = await shouldSendNotification('user-123', 'comment');

      expect(result).toBe(false);
    });

    it('should handle RPC errors', async () => {
      (mockSupabase.rpc as jest.Mock).mockRejectedValue(new Error('Database error'));

      const result = await shouldSendNotification('user-123', 'like');

      expect(result).toBe(false);
    });
  });
});
