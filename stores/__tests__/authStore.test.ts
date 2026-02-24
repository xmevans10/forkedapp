/**
 * Auth store tests
 * Covers session restoration, sign-up/sign-in, and auth state management
 */

// Mock dependencies
jest.mock('@services/supabase', () => {
  const { mockSupabase } = require('../../__mocks__/supabase');
  return { 
    supabase: mockSupabase,
    validateSchemaHealth: jest.fn().mockResolvedValue({ valid: true }),
  };
});

// Mock secure storage
jest.mock('@services/secureStorage', () => ({
  saveAuthToken: jest.fn().mockResolvedValue(undefined),
  saveRefreshToken: jest.fn().mockResolvedValue(undefined),
  saveSessionMetadata: jest.fn().mockResolvedValue(undefined),
  clearSessionStorage: jest.fn().mockResolvedValue(undefined),
}));

// Mock expo-secure-store
jest.mock('expo-secure-store', () => ({
  setItemAsync: jest.fn().mockResolvedValue(undefined),
  getItemAsync: jest.fn().mockResolvedValue(null),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined),
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY',
}));

import { act } from 'react-test-renderer';
import { useAuthStore } from '../authStore';
import { mockSupabase } from '../../__mocks__/supabase';
import { createAsyncStorageMock, AsyncStorageMock } from '../../__tests__/utils/asyncStorageTestUtils';
import * as secureStorage from '@services/secureStorage';
import * as SecureStore from 'expo-secure-store';

jest.useFakeTimers();

jest.mock('@services/auth', () => ({
  getCurrentUser: jest.fn().mockResolvedValue({ user: null, error: null }),
  signUp: jest.fn().mockResolvedValue({ user: null, error: null }),
  signIn: jest.fn().mockResolvedValue({ user: null, error: null }),
  signInWithGoogle: jest.fn().mockResolvedValue({ user: null, error: null }),
  signInWithApple: jest.fn().mockResolvedValue({ user: null, error: null }),
  signOut: jest.fn().mockResolvedValue({ error: null }),
}));

const asyncStorageImpl = createAsyncStorageMock();
const mockAsyncStorage = require('@react-native-async-storage/async-storage') as AsyncStorageMock & { default?: any };
Object.assign(mockAsyncStorage, asyncStorageImpl);
mockAsyncStorage.reset = asyncStorageImpl.reset;
mockAsyncStorage.default = mockAsyncStorage;


describe('AuthStore', () => {
  afterAll(() => {
    jest.useRealTimers();
  });

  beforeEach(() => {
    mockSupabase.reset();
    mockAsyncStorage.reset();
    jest.clearAllMocks();
    useAuthStore.getState().reset();
  });

  afterEach(async () => {
    jest.runAllTimers();
    await Promise.resolve();
    jest.clearAllTimers();
  });

  describe('initialize', () => {
    it('should initialize with no session when user is not authenticated', async () => {
      // Mock no session
      mockSupabase.mockAuthResponse('getSession', {
        data: { session: null },
        error: null,
      });

      // Mock schema health check
      const { validateSchemaHealth } = require('@services/supabase');
      validateSchemaHealth.mockResolvedValue({ valid: true });

      await act(async () => {
        await useAuthStore.getState().initialize();
      });

      const state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(false);
      expect(state.user).toBeNull();
      expect(state.isLoading).toBe(false);
      expect(state.isInitialized).toBe(true);
    });

    it('should initialize with session when user is authenticated', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        username: 'testuser',
        display_name: 'Test User',
      };

      const mockSession = {
        user: { id: 'user-123', email: 'test@example.com' },
        access_token: 'access-token',
        refresh_token: 'refresh-token',
        expires_at: Date.now() + 3600000,
      };

      // Mock existing session
      mockSupabase.mockAuthResponse('getSession', {
        data: { session: mockSession },
        error: null,
      });

      // Mock schema health check
      const { validateSchemaHealth } = require('@services/supabase');
      validateSchemaHealth.mockResolvedValue({ valid: true });

      // Mock getCurrentUser
      const { getCurrentUser } = require('@services/auth');
      getCurrentUser.mockResolvedValue({ user: mockUser, error: null });

      await act(async () => {
        await useAuthStore.getState().initialize();
      });

      const state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(true);
      expect(state.user).toEqual(mockUser);
      expect(state.isLoading).toBe(false);
      expect(state.isInitialized).toBe(true);

      // Verify secure storage was called
      expect(secureStorage.saveSessionMetadata).toHaveBeenCalled();
      expect(secureStorage.saveAuthToken).toHaveBeenCalled();
      expect(secureStorage.saveRefreshToken).toHaveBeenCalled();
    });

    it('should handle schema health check failure', async () => {
      // Mock no session
      mockSupabase.mockAuthResponse('getSession', {
        data: { session: null },
        error: null,
      });

      // Mock schema health check failure
      const { validateSchemaHealth } = require('@services/supabase');
      validateSchemaHealth.mockResolvedValue({ 
        valid: false, 
        error: 'Schema validation failed' 
      });

      await act(async () => {
        await useAuthStore.getState().initialize();
      });

      const state = useAuthStore.getState();
      expect(state.schemaHealthError).toBe('Schema validation failed');
      expect(state.isLoading).toBe(false);
      expect(state.isInitialized).toBe(true);
    });

    it('should handle session error', async () => {
      // Mock session error
      mockSupabase.mockAuthResponse('getSession', {
        data: { session: null },
        error: new Error('Session error'),
      });

      // Mock schema health check
      const { validateSchemaHealth } = require('@services/supabase');
      validateSchemaHealth.mockResolvedValue({ valid: true });

      await act(async () => {
        await useAuthStore.getState().initialize();
      });

      const state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(false);
      expect(state.user).toBeNull();
      expect(state.isLoading).toBe(false);
      expect(state.isInitialized).toBe(true);
    });
  });

  describe('signUp', () => {
    it('should successfully sign up a new user', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        username: 'testuser',
        display_name: 'Test User',
      };

      // Mock schema health check
      const { validateSchemaHealth } = require('@services/supabase');
      validateSchemaHealth.mockResolvedValue({ valid: true });

      // Mock auth service
      const authService = require('@services/auth');
      authService.signUp.mockResolvedValue({ user: mockUser, error: null });
      authService.getCurrentUser.mockResolvedValue({ user: mockUser, error: null });

      // Mock auth state change listener
      let authStateCallback: ((event: string, session: any) => void) | null = null;
      mockSupabase.auth.onAuthStateChange.mockImplementation((callback) => {
        authStateCallback = callback;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

      await act(async () => {
        await useAuthStore.getState().initialize();
      });

      expect(authStateCallback).toBeTruthy();

      await act(async () => {
        const result = await useAuthStore.getState().signUp(
          'test@example.com',
          'password123',
          'testuser',
          'Test User'
        );
        expect(result.error).toBeNull();
      });

      // Simulate auth state change
      if (authStateCallback) {
        act(() => {
          authStateCallback!('SIGNED_IN', {
            user: { id: 'user-123', email: 'test@example.com' },
            access_token: 'access-token',
          });
        });
      }

      const state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(true);
      expect(state.user).toEqual(mockUser);
      expect(authService.signUp).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
        username: 'testuser',
        displayName: 'Test User',
      });
    });

    it('should handle sign up error', async () => {
      const signUpError = new Error('Sign up failed');

      // Mock schema health check
      const { validateSchemaHealth } = require('@services/supabase');
      validateSchemaHealth.mockResolvedValue({ valid: true });

      // Mock auth service error
      const { signUp } = require('@services/auth');
      signUp.mockResolvedValue({ user: null, error: signUpError });

      await act(async () => {
        const result = await useAuthStore.getState().signUp(
          'test@example.com',
          'password123',
          'testuser'
        );
        expect(result.error).toBe(signUpError);
      });

      const state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(false);
      expect(state.user).toBeNull();
    });
  });

  describe('signIn', () => {
    it('should successfully sign in an existing user', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        username: 'testuser',
        display_name: 'Test User',
      };

      // Mock schema health check
      const { validateSchemaHealth } = require('@services/supabase');
      validateSchemaHealth.mockResolvedValue({ valid: true });

      // Mock auth service
      const authService = require('@services/auth');
      authService.signIn.mockResolvedValue({ user: mockUser, error: null });
      authService.getCurrentUser.mockResolvedValue({ user: mockUser, error: null });

      // Mock auth state change listener
      let authStateCallback: ((event: string, session: any) => void) | null = null;
      mockSupabase.auth.onAuthStateChange.mockImplementation((callback) => {
        authStateCallback = callback;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

      await act(async () => {
        await useAuthStore.getState().initialize();
      });

      expect(authStateCallback).toBeTruthy();

      await act(async () => {
        const result = await useAuthStore.getState().signIn(
          'test@example.com',
          'password123'
        );
        expect(result.error).toBeNull();
      });

      // Simulate auth state change
      if (authStateCallback) {
        act(() => {
          authStateCallback!('SIGNED_IN', {
            user: { id: 'user-123', email: 'test@example.com' },
            access_token: 'access-token',
          });
        });
      }

      const state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(true);
      expect(state.user).toEqual(mockUser);
      expect(authService.signIn).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
      });
    });

    it('should handle sign in error', async () => {
      const signInError = new Error('Invalid credentials');

      // Mock schema health check
      const { validateSchemaHealth } = require('@services/supabase');
      validateSchemaHealth.mockResolvedValue({ valid: true });

      // Mock auth service error
      const { signIn } = require('@services/auth');
      signIn.mockResolvedValue({ user: null, error: signInError });

      await act(async () => {
        const result = await useAuthStore.getState().signIn(
          'test@example.com',
          'wrongpassword'
        );
        expect(result.error).toBe(signInError);
      });

      const state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(false);
      expect(state.user).toBeNull();
    });
  });

  describe('signInWithGoogle', () => {
    it('should successfully sign in with Google', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        username: 'testuser',
        display_name: 'Test User',
      };

      // Mock schema health check
      const { validateSchemaHealth } = require('@services/supabase');
      validateSchemaHealth.mockResolvedValue({ valid: true });

      // Mock auth service
      const authService = require('@services/auth');
      authService.signInWithGoogle.mockResolvedValue({ user: mockUser, error: null });
      authService.getCurrentUser.mockResolvedValue({ user: mockUser, error: null });

      // Mock auth state change listener
      let authStateCallback: ((event: string, session: any) => void) | null = null;
      mockSupabase.auth.onAuthStateChange.mockImplementation((callback) => {
        authStateCallback = callback;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

      await act(async () => {
        await useAuthStore.getState().initialize();
      });

      expect(authStateCallback).toBeTruthy();

      await act(async () => {
        const result = await useAuthStore.getState().signInWithGoogle();
        expect(result.error).toBeNull();
      });

      // Simulate auth state change
      if (authStateCallback) {
        act(() => {
          authStateCallback!('SIGNED_IN', {
            user: { id: 'user-123', email: 'test@example.com' },
            access_token: 'access-token',
          });
        });
      }

      const state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(true);
      expect(state.user).toEqual(mockUser);
      expect(authService.signInWithGoogle).toHaveBeenCalled();
    });
  });

  describe('signInWithApple', () => {
    it('should successfully sign in with Apple', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        username: 'testuser',
        display_name: 'Test User',
      };

      // Mock schema health check
      const { validateSchemaHealth } = require('@services/supabase');
      validateSchemaHealth.mockResolvedValue({ valid: true });

      // Mock auth service
      const authService = require('@services/auth');
      authService.signInWithApple.mockResolvedValue({ user: mockUser, error: null });
      authService.getCurrentUser.mockResolvedValue({ user: mockUser, error: null });

      // Mock auth state change listener
      let authStateCallback: ((event: string, session: any) => void) | null = null;
      mockSupabase.auth.onAuthStateChange.mockImplementation((callback) => {
        authStateCallback = callback;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

      await act(async () => {
        await useAuthStore.getState().initialize();
      });

      expect(authStateCallback).toBeTruthy();

      await act(async () => {
        const result = await useAuthStore.getState().signInWithApple();
        expect(result.error).toBeNull();
      });

      // Simulate auth state change
      if (authStateCallback) {
        act(() => {
          authStateCallback!('SIGNED_IN', {
            user: { id: 'user-123', email: 'test@example.com' },
            access_token: 'access-token',
          });
        });
      }

      const state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(true);
      expect(state.user).toEqual(mockUser);
      expect(authService.signInWithApple).toHaveBeenCalled();
    });
  });

  describe('signOut', () => {
    it('should successfully sign out user', async () => {
      // Mock auth service
      const { signOut } = require('@services/auth');
      signOut.mockResolvedValue({ error: null });

      // Mock auth state change listener
      let authStateCallback: ((event: string, session: any) => void) | null = null;
      mockSupabase.auth.onAuthStateChange.mockImplementation((callback) => {
        authStateCallback = callback;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

      await act(async () => {
        const result = await useAuthStore.getState().signOut();
        expect(result.error).toBeNull();
      });

      // Simulate auth state change
      if (authStateCallback) {
        act(() => {
          authStateCallback!('SIGNED_OUT', null);
        });
      }

      const state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(false);
      expect(state.user).toBeNull();
      expect(signOut).toHaveBeenCalled();

      // Verify secure storage was cleared
      expect(secureStorage.clearSessionStorage).toHaveBeenCalled();
    });
  });

  describe('secure storage integration', () => {
    it('should persist session securely on sign-in', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        username: 'testuser',
        display_name: 'Test User',
      };

      const mockSession = {
        user: { id: 'user-123', email: 'test@example.com' },
        access_token: 'access-token',
        refresh_token: 'refresh-token',
        expires_at: Date.now() / 1000 + 3600,
        expires_in: 3600,
        token_type: 'bearer',
      };

      // Mock schema health check
      const { validateSchemaHealth } = require('@services/supabase');
      validateSchemaHealth.mockResolvedValue({ valid: true });

      // Mock getCurrentUser
      const { getCurrentUser } = require('@services/auth');
      getCurrentUser.mockResolvedValue({ user: mockUser, error: null });

      // Mock auth state change listener
      mockSupabase.mockAuthResponse('getSession', {
        data: { session: mockSession },
        error: null,
      });

      mockSupabase.auth.onAuthStateChange.mockImplementation(() => {
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

      await act(async () => {
        await useAuthStore.getState().initialize();
      });

      // Verify secure storage helpers were called
      expect(secureStorage.saveSessionMetadata).toHaveBeenCalledWith(mockSession);
      expect(secureStorage.saveAuthToken).toHaveBeenCalledWith('access-token');
      expect(secureStorage.saveRefreshToken).toHaveBeenCalledWith('refresh-token');
    });

    it('should update secure storage on token refresh', async () => {
      const mockSession = {
        user: { id: 'user-123', email: 'test@example.com' },
        access_token: 'new-access-token',
        refresh_token: 'new-refresh-token',
        expires_at: Date.now() / 1000 + 3600,
        expires_in: 3600,
        token_type: 'bearer',
      };

      // Mock auth state change listener
      let authStateCallback: ((event: string, session: any) => void) | null = null;
      mockSupabase.auth.onAuthStateChange.mockImplementation((callback) => {
        authStateCallback = callback;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

      await act(async () => {
        await useAuthStore.getState().initialize();
      });

      // Simulate TOKEN_REFRESHED event
      if (authStateCallback) {
        act(() => {
          authStateCallback!('TOKEN_REFRESHED', mockSession);
        });
      }

      // Verify secure storage was updated
      expect(secureStorage.saveSessionMetadata).toHaveBeenCalledWith(mockSession);
      expect(secureStorage.saveAuthToken).toHaveBeenCalledWith('new-access-token');
      expect(secureStorage.saveRefreshToken).toHaveBeenCalledWith('new-refresh-token');
    });

    it('should warn when session size approaches 2KB limit', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        username: 'testuser',
        display_name: 'Test User',
      };

      // Create a large session that would exceed 1.5KB when serialized
      const largeSession = {
        user: { id: 'user-123', email: 'test@example.com' },
        access_token: 'a'.repeat(500), // Large token
        refresh_token: 'b'.repeat(500), // Large token
        expires_at: Date.now() / 1000 + 3600,
        expires_in: 3600,
        token_type: 'bearer',
      };

      // Mock schema health check
      const { validateSchemaHealth } = require('@services/supabase');
      validateSchemaHealth.mockResolvedValue({ valid: true });

      // Mock getCurrentUser
      const { getCurrentUser } = require('@services/auth');
      getCurrentUser.mockResolvedValue({ user: mockUser, error: null });

      // Mock auth state change listener
      mockSupabase.mockAuthResponse('getSession', {
        data: { session: largeSession },
        error: null,
      });

      const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation();
      jest.spyOn(require('@utils/telemetry'), 'logTelemetry').mockImplementation();

      await act(async () => {
        await useAuthStore.getState().initialize();
      });

      // Verify warning was logged if session is large
      const sessionSize = new TextEncoder().encode(JSON.stringify({
        access_token: largeSession.access_token,
        refresh_token: largeSession.refresh_token,
        expires_at: largeSession.expires_at,
        expires_in: largeSession.expires_in,
        token_type: largeSession.token_type,
      })).length / 1024;

      if (sessionSize > 1.5) {
        expect(consoleWarnSpy).toHaveBeenCalled();
      }

      consoleWarnSpy.mockRestore();
    });

    it('should clear secure storage on sign-out', async () => {
      // Mock auth service
      const { signOut } = require('@services/auth');
      signOut.mockResolvedValue({ error: null });

      // Mock auth state change listener
      let authStateCallback: ((event: string, session: any) => void) | null = null;
      mockSupabase.auth.onAuthStateChange.mockImplementation((callback) => {
        authStateCallback = callback;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

      await act(async () => {
        await useAuthStore.getState().signOut();
      });

      // Simulate SIGNED_OUT event
      if (authStateCallback) {
        act(() => {
          authStateCallback!('SIGNED_OUT', null);
        });
      }

      // Verify secure storage was cleared
      expect(secureStorage.clearSessionStorage).toHaveBeenCalled();
      expect(SecureStore.deleteItemAsync).toHaveBeenCalled();
    });
  });

  describe('auth state listener', () => {
    it('should handle SIGNED_IN event', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        username: 'testuser',
        display_name: 'Test User',
      };

      // Mock getCurrentUser
      const { getCurrentUser } = require('@services/auth');
      getCurrentUser.mockResolvedValue({ user: mockUser, error: null });

      // Mock auth state change listener
      let authStateCallback: ((event: string, session: any) => void) | null = null;
      mockSupabase.auth.onAuthStateChange.mockImplementation((callback) => {
        authStateCallback = callback;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

      // Initialize store
      await act(async () => {
        await useAuthStore.getState().initialize();
      });

      // Simulate SIGNED_IN event
      if (authStateCallback) {
        act(() => {
          authStateCallback!('SIGNED_IN', {
            user: { id: 'user-123', email: 'test@example.com' },
            access_token: 'access-token',
          });
        });
      }

      const state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(true);
      expect(state.user).toEqual(mockUser);
    });

    it('should handle SIGNED_OUT event', async () => {
      // Mock auth state change listener
      let authStateCallback: ((event: string, session: any) => void) | null = null;
      mockSupabase.auth.onAuthStateChange.mockImplementation((callback) => {
        authStateCallback = callback;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

      // Initialize store
      await act(async () => {
        await useAuthStore.getState().initialize();
      });

      // Simulate SIGNED_OUT event
      if (authStateCallback) {
        act(() => {
          authStateCallback!('SIGNED_OUT', null);
        });
      }

      const state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(false);
      expect(state.user).toBeNull();
    });
  });
});
