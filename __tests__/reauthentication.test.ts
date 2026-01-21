/**
 * Reauthentication Utilities Tests
 * Tests the 2FA enforcement logic based on user creation date
 */

import { requiresReauthentication, shouldEncourageReauthentication, getReauthenticationMessage } from '../utils/reauthentication';
import type { User } from '../types';

// Mock user factory
const createMockUser = (createdAt: string): User => ({
  id: 'test-user-id',
  username: 'testuser',
  display_name: 'Test User',
  avatar_url: null,
  cover_url: null,
  bio: null,
  has_completed_onboarding: true,
  dietary_preferences: [],
  interests: [],
  allergens: [],
  skill_level: 'intermediate',
  price_sensitivity: 'moderate',
  home_locale: null,
  preferred_time_of_day: [],
  portion_size_preference: null,
  last_username_change_at: null,
  created_at: createdAt,
  updated_at: createdAt,
});

describe('Reauthentication Utilities', () => {
  describe('requiresReauthentication', () => {
    it('should return false for null user', () => {
      expect(requiresReauthentication(null)).toBe(false);
    });

    it('should return true for users created after enforcement date', () => {
      const newUser = createMockUser('2026-01-15T00:00:00Z');
      expect(requiresReauthentication(newUser)).toBe(true);
    });

    it('should return false for users created before enforcement date', () => {
      const oldUser = createMockUser('2026-01-13T00:00:00Z');
      expect(requiresReauthentication(oldUser)).toBe(false);
    });

    it('should return true for users created exactly on enforcement date', () => {
      const boundaryUser = createMockUser('2026-01-14T00:00:00Z');
      expect(requiresReauthentication(boundaryUser)).toBe(true);
    });
  });

  describe('shouldEncourageReauthentication', () => {
    it('should return false for null user', () => {
      expect(shouldEncourageReauthentication(null)).toBe(false);
    });

    it('should return true for users created before enforcement date', () => {
      const oldUser = createMockUser('2026-01-13T00:00:00Z');
      expect(shouldEncourageReauthentication(oldUser)).toBe(true);
    });

    it('should return false for users created after enforcement date', () => {
      const newUser = createMockUser('2026-01-15T00:00:00Z');
      expect(shouldEncourageReauthentication(newUser)).toBe(false);
    });
  });

  describe('getReauthenticationMessage', () => {
    it('should return generic message for null user', () => {
      const message = getReauthenticationMessage(null);
      expect(message).toBe('Verify your identity to continue.');
    });

    it('should return mandatory message for new users', () => {
      const newUser = createMockUser('2026-01-15T00:00:00Z');
      const message = getReauthenticationMessage(newUser);
      expect(message).toContain('must verify');
      expect(message).toContain('security');
    });

    it('should return recommendation message for existing users', () => {
      const oldUser = createMockUser('2026-01-13T00:00:00Z');
      const message = getReauthenticationMessage(oldUser);
      expect(message).toContain('recommend');
      expect(message).toContain('enhanced security');
    });
  });
});
