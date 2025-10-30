/**
 * Auth store tests
 * Covers session restoration, sign-up/sign-in, and auth state management
 */

// Mock dependencies
jest.mock('@services/supabase', () => {
  const { mockSupabase } = require('../../__mocks__/supabase');
  return { supabase: mockSupabase };
});

import { act } from 'react-test-renderer';
import { useAuthStore } from '../authStore';
import { mockSupabase } from '../../__mocks__/supabase';
import { createAsyncStorageMock } from '../../__tests__/utils/asyncStorageTestUtils';

jest.mock('@services/auth', () => ({
  getCurrentUser: jest.fn(),
  signUp: jest.fn(),
  signIn: jest.fn(),
  signInWithGoogle: jest.fn(),
  signInWithApple: jest.fn(),
  signOut: jest.fn(),
}));

jest.mock('@services/entitlements', () => ({
  validateSchemaHealth: jest.fn(),
}));

const mockAsyncStorage = createAsyncStorageMock();

jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);

describe('AuthStore', () => {
  beforeEach(() => {
    mockSupabase.reset();
    mockAsyncStorage.reset();
    useAuthStore.getState().reset?.();
  });

  describe('initialize', () => {
    it('should initialize with no session when user is not authenticated', async () => {
      // Mock no session
      mockSupabase.mockAuthResponse('getSession', {
        data: { session: null },
        error: null,
      });

      // Mock schema health check
      const { validateSchemaHealth } = require('@services/entitlements');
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
      const { validateSchemaHealth } = require('@services/entitlements');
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
    });

    it('should handle schema health check failure', async () => {
      // Mock no session
      mockSupabase.mockAuthResponse('getSession', {
        data: { session: null },
        error: null,
      });

      // Mock schema health check failure
      const { validateSchemaHealth } = require('@services/entitlements');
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
      const { validateSchemaHealth } = require('@services/entitlements');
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
      const { validateSchemaHealth } = require('@services/entitlements');
      validateSchemaHealth.mockResolvedValue({ valid: true });

      // Mock auth service
      const { signUp } = require('@services/auth');
      signUp.mockResolvedValue({ user: mockUser, error: null });

      // Mock auth state change listener
      let authStateCallback: (event: string, session: any) => void;
      mockSupabase.auth.onAuthStateChange.mockImplementation((callback) => {
        authStateCallback = callback;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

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
          authStateCallback('SIGNED_IN', {
            user: { id: 'user-123', email: 'test@example.com' },
            access_token: 'access-token',
          });
        });
      }

      const state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(true);
      expect(state.user).toEqual(mockUser);
      expect(signUp).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
        username: 'testuser',
        displayName: 'Test User',
      });
    });

    it('should handle sign up error', async () => {
      const signUpError = new Error('Sign up failed');

      // Mock schema health check
      const { validateSchemaHealth } = require('@services/entitlements');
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
      const { validateSchemaHealth } = require('@services/entitlements');
      validateSchemaHealth.mockResolvedValue({ valid: true });

      // Mock auth service
      const { signIn } = require('@services/auth');
      signIn.mockResolvedValue({ user: mockUser, error: null });

      // Mock auth state change listener
      let authStateCallback: (event: string, session: any) => void;
      mockSupabase.auth.onAuthStateChange.mockImplementation((callback) => {
        authStateCallback = callback;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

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
          authStateCallback('SIGNED_IN', {
            user: { id: 'user-123', email: 'test@example.com' },
            access_token: 'access-token',
          });
        });
      }

      const state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(true);
      expect(state.user).toEqual(mockUser);
      expect(signIn).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
      });
    });

    it('should handle sign in error', async () => {
      const signInError = new Error('Invalid credentials');

      // Mock schema health check
      const { validateSchemaHealth } = require('@services/entitlements');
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
      const { validateSchemaHealth } = require('@services/entitlements');
      validateSchemaHealth.mockResolvedValue({ valid: true });

      // Mock auth service
      const { signInWithGoogle } = require('@services/auth');
      signInWithGoogle.mockResolvedValue({ user: mockUser, error: null });

      // Mock auth state change listener
      let authStateCallback: (event: string, session: any) => void;
      mockSupabase.auth.onAuthStateChange.mockImplementation((callback) => {
        authStateCallback = callback;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

      await act(async () => {
        const result = await useAuthStore.getState().signInWithGoogle();
        expect(result.error).toBeNull();
      });

      // Simulate auth state change
      if (authStateCallback) {
        act(() => {
          authStateCallback('SIGNED_IN', {
            user: { id: 'user-123', email: 'test@example.com' },
            access_token: 'access-token',
          });
        });
      }

      const state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(true);
      expect(state.user).toEqual(mockUser);
      expect(signInWithGoogle).toHaveBeenCalled();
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
      const { validateSchemaHealth } = require('@services/entitlements');
      validateSchemaHealth.mockResolvedValue({ valid: true });

      // Mock auth service
      const { signInWithApple } = require('@services/auth');
      signInWithApple.mockResolvedValue({ user: mockUser, error: null });

      // Mock auth state change listener
      let authStateCallback: (event: string, session: any) => void;
      mockSupabase.auth.onAuthStateChange.mockImplementation((callback) => {
        authStateCallback = callback;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

      await act(async () => {
        const result = await useAuthStore.getState().signInWithApple();
        expect(result.error).toBeNull();
      });

      // Simulate auth state change
      if (authStateCallback) {
        act(() => {
          authStateCallback('SIGNED_IN', {
            user: { id: 'user-123', email: 'test@example.com' },
            access_token: 'access-token',
          });
        });
      }

      const state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(true);
      expect(state.user).toEqual(mockUser);
      expect(signInWithApple).toHaveBeenCalled();
    });
  });

  describe('signOut', () => {
    it('should successfully sign out user', async () => {
      // Mock auth service
      const { signOut } = require('@services/auth');
      signOut.mockResolvedValue({ error: null });

      // Mock auth state change listener
      let authStateCallback: (event: string, session: any) => void;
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
          authStateCallback('SIGNED_OUT', null);
        });
      }

      const state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(false);
      expect(state.user).toBeNull();
      expect(signOut).toHaveBeenCalled();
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
      let authStateCallback: (event: string, session: any) => void;
      mockSupabase.auth.onAuthStateChange.mockImplementation((callback) => {
        authStateCallback = callback;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

      // Initialize store
      await act(async () => {
        await useAuthStore.getState().initialize();
      });

      // Simulate SIGNED_IN event
      act(() => {
        authStateCallback('SIGNED_IN', {
          user: { id: 'user-123', email: 'test@example.com' },
          access_token: 'access-token',
        });
      });

      const state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(true);
      expect(state.user).toEqual(mockUser);
    });

    it('should handle SIGNED_OUT event', async () => {
      // Mock auth state change listener
      let authStateCallback: (event: string, session: any) => void;
      mockSupabase.auth.onAuthStateChange.mockImplementation((callback) => {
        authStateCallback = callback;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

      // Initialize store
      await act(async () => {
        await useAuthStore.getState().initialize();
      });

      // Simulate SIGNED_OUT event
      act(() => {
        authStateCallback('SIGNED_OUT', null);
      });

      const state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(false);
      expect(state.user).toBeNull();
    });
  });
});
