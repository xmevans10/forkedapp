/**
 * Secure storage tests
 * Verifies token persistence and session management with Expo SecureStore
 */

// Mock expo-secure-store before importing the module
jest.mock('expo-secure-store', () => {
  const store: Record<string, string> = {};
  return {
    setItemAsync: jest.fn(async (key: string, value: string) => {
      store[key] = value;
    }),
    getItemAsync: jest.fn(async (key: string) => {
      return store[key] || null;
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      delete store[key];
    }),
    // Expose store for test cleanup
    __clearStore: () => {
      Object.keys(store).forEach(key => delete store[key]);
    },
    __getStore: () => store,
  };
});

import * as SecureStore from 'expo-secure-store';
import {
  saveAuthToken,
  getAuthToken,
  clearAuthToken,
  saveRefreshToken,
  getRefreshToken,
  clearRefreshToken,
  saveSessionMetadata,
  getSessionMetadata,
  clearSessionStorage,
} from '../secureStorage';
import type { Session } from '@supabase/supabase-js';

const mockSecureStore = SecureStore as jest.Mocked<typeof SecureStore> & {
  __clearStore: () => void;
  __getStore: () => Record<string, string>;
};

describe('Secure Storage', () => {
  beforeEach(() => {
    mockSecureStore.__clearStore();
    jest.clearAllMocks();
  });

  describe('Auth Token', () => {
    it('should save auth token', async () => {
      const token = 'test-access-token-123';
      await saveAuthToken(token);

      expect(mockSecureStore.setItemAsync).toHaveBeenCalledWith(
        'forked.auth.accessToken',
        token,
        expect.objectContaining({
          keychainService: 'com.forked.auth',
          keychainAccessible: expect.any(String),
        })
      );
    });

    it('should retrieve auth token', async () => {
      const token = 'test-access-token-456';
      mockSecureStore.__getStore()['forked.auth.accessToken'] = token;

      const result = await getAuthToken();

      expect(result).toBe(token);
      expect(mockSecureStore.getItemAsync).toHaveBeenCalledWith(
        'forked.auth.accessToken',
        expect.any(Object)
      );
    });

    it('should return null when token does not exist', async () => {
      const result = await getAuthToken();
      expect(result).toBeNull();
    });

    it('should clear auth token', async () => {
      mockSecureStore.__getStore()['forked.auth.accessToken'] = 'test-token';
      await clearAuthToken();

      expect(mockSecureStore.deleteItemAsync).toHaveBeenCalledWith(
        'forked.auth.accessToken',
        expect.any(Object)
      );
      const result = await getAuthToken();
      expect(result).toBeNull();
    });

    it('should not save empty token', async () => {
      await saveAuthToken('');
      await saveAuthToken(null as any);

      // Should not call setItemAsync for empty/null tokens
      expect(mockSecureStore.setItemAsync).not.toHaveBeenCalled();
    });

    it('should handle SecureStore errors gracefully', async () => {
      const error = new Error('SecureStore error');
      mockSecureStore.setItemAsync.mockRejectedValueOnce(error);

      // Should not throw
      await expect(saveAuthToken('test-token')).resolves.not.toThrow();
    });
  });

  describe('Refresh Token', () => {
    it('should save refresh token', async () => {
      const token = 'test-refresh-token-123';
      await saveRefreshToken(token);

      expect(mockSecureStore.setItemAsync).toHaveBeenCalledWith(
        'forked.auth.refreshToken',
        token,
        expect.any(Object)
      );
    });

    it('should retrieve refresh token', async () => {
      const token = 'test-refresh-token-456';
      mockSecureStore.__getStore()['forked.auth.refreshToken'] = token;

      const result = await getRefreshToken();

      expect(result).toBe(token);
      expect(mockSecureStore.getItemAsync).toHaveBeenCalledWith(
        'forked.auth.refreshToken',
        expect.any(Object)
      );
    });

    it('should return null when refresh token does not exist', async () => {
      const result = await getRefreshToken();
      expect(result).toBeNull();
    });

    it('should clear refresh token', async () => {
      mockSecureStore.__getStore()['forked.auth.refreshToken'] = 'test-token';
      await clearRefreshToken();

      expect(mockSecureStore.deleteItemAsync).toHaveBeenCalledWith(
        'forked.auth.refreshToken',
        expect.any(Object)
      );
      const result = await getRefreshToken();
      expect(result).toBeNull();
    });

    it('should not save empty refresh token', async () => {
      await saveRefreshToken('');
      await saveRefreshToken(null as any);

      expect(mockSecureStore.setItemAsync).not.toHaveBeenCalled();
    });
  });

  describe('Session Metadata', () => {
    const mockSession: Session = {
      access_token: 'access-token-123',
      refresh_token: 'refresh-token-456',
      expires_at: Date.now() / 1000 + 3600,
      expires_in: 3600,
      token_type: 'bearer',
      user: {
        id: 'user-123',
        email: 'test@example.com',
        aud: 'authenticated',
        role: 'authenticated',
        app_metadata: {},
        user_metadata: {},
        created_at: new Date().toISOString(),
      },
    };

    it('should save session metadata', async () => {
      await saveSessionMetadata(mockSession);

      expect(mockSecureStore.setItemAsync).toHaveBeenCalledWith(
        'forked.auth.sessionMetadata',
        expect.any(String),
        expect.any(Object)
      );

      const stored = await getSessionMetadata();
      expect(stored).toBeDefined();
      expect(stored?.access_token).toBe('access-token-123');
      expect(stored?.refresh_token).toBe('refresh-token-456');
    });

    it('should trim session to essential fields only', async () => {
      await saveSessionMetadata(mockSession);
      const stored = await getSessionMetadata();

      expect(stored).not.toHaveProperty('user');
      expect(stored).toHaveProperty('access_token');
      expect(stored).toHaveProperty('refresh_token');
      expect(stored).toHaveProperty('expires_at');
      expect(stored).toHaveProperty('expires_in');
      expect(stored).toHaveProperty('token_type');
    });

    it('should retrieve session metadata', async () => {
      await saveSessionMetadata(mockSession);
      const result = await getSessionMetadata();

      expect(result).toBeDefined();
      expect(result?.access_token).toBe(mockSession.access_token);
      expect(result?.refresh_token).toBe(mockSession.refresh_token);
      expect(result?.expires_at).toBe(mockSession.expires_at);
      expect(result?.expires_in).toBe(mockSession.expires_in);
      expect(result?.token_type).toBe(mockSession.token_type);
    });

    it('should return null when session metadata does not exist', async () => {
      const result = await getSessionMetadata();
      expect(result).toBeNull();
    });

    it('should handle SecureStore errors gracefully', async () => {
      const error = new Error('SecureStore error');
      mockSecureStore.setItemAsync.mockRejectedValueOnce(error);

      await expect(saveSessionMetadata(mockSession)).resolves.not.toThrow();
    });

    it('should handle invalid JSON in stored metadata', async () => {
      mockSecureStore.__getStore()['forked.auth.sessionMetadata'] = 'invalid-json';
      mockSecureStore.getItemAsync.mockResolvedValueOnce('invalid-json');

      const result = await getSessionMetadata();
      // Should handle parse error gracefully
      expect(mockSecureStore.getItemAsync).toHaveBeenCalled();
    });
  });

  describe('clearSessionStorage', () => {
    it('should clear all tokens and metadata', async () => {
      await saveAuthToken('test-access');
      await saveRefreshToken('test-refresh');
      await saveSessionMetadata({
        access_token: 'access',
        refresh_token: 'refresh',
        expires_at: Date.now() / 1000 + 3600,
        expires_in: 3600,
        token_type: 'bearer',
        user: {
          id: 'user-1',
          email: 'test@example.com',
          aud: 'authenticated',
          role: 'authenticated',
          app_metadata: {},
          user_metadata: {},
          created_at: new Date().toISOString(),
        },
      } as Session);

      await clearSessionStorage();

      expect(await getAuthToken()).toBeNull();
      expect(await getRefreshToken()).toBeNull();
      expect(await getSessionMetadata()).toBeNull();
    });

    it('should handle partial failures gracefully', async () => {
      mockSecureStore.deleteItemAsync.mockRejectedValueOnce(new Error('Delete failed'));

      await expect(clearSessionStorage()).resolves.not.toThrow();
    });

    it('should clear all items even if some are missing', async () => {
      // Only save some tokens
      await saveAuthToken('test-access');

      await clearSessionStorage();

      expect(await getAuthToken()).toBeNull();
      expect(await getRefreshToken()).toBeNull();
      expect(await getSessionMetadata()).toBeNull();
    });
  });
});

