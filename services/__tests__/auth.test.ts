/**
 * Auth service tests
 * Covers sign-up, sign-in, OAuth, and session management
 */

// Mock native modules first - before importing auth service
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    signIn: jest.fn().mockResolvedValue({
      idToken: 'google-id-token',
      user: { name: 'Test User', email: 'test@example.com' },
    }),
    signOut: jest.fn(),
    isSignedIn: jest.fn(),
    hasPlayServices: jest.fn().mockResolvedValue(true),
  },
}));

jest.mock('expo-apple-authentication', () => {
  const mockSignIn = jest.fn().mockResolvedValue({
    identityToken: 'apple-identity-token',
    nonce: 'apple-nonce',
    fullName: { givenName: 'Test', familyName: 'User' },
  });
  
  return {
    // Export at module level for import * as AppleAuthentication
    AppleAuthenticationScope: {
      FULL_NAME: 0,
      EMAIL: 1,
    },
    AppleAuthenticationOperation: {
      LOGIN: 0,
      IMPLICIT: 1,
      REFRESH: 2,
      LOGOUT: 3,
    },
    signInAsync: mockSignIn,
    isAvailableAsync: jest.fn().mockResolvedValue(true),
    // Also export as AppleAuthentication for consistency
    AppleAuthentication: {
      signInAsync: mockSignIn,
      isAvailableAsync: jest.fn().mockResolvedValue(true),
      AppleAuthenticationScope: {
        FULL_NAME: 0,
        EMAIL: 1,
      },
      AppleAuthenticationOperation: {
        LOGIN: 0,
        IMPLICIT: 1,
        REFRESH: 2,
        LOGOUT: 3,
      },
    },
  };
});

// Mock the auth service dependencies - must be before imports
jest.mock('../supabase', () => {
  const { mockSupabase } = require('../../__mocks__/supabase');
  return { supabase: mockSupabase };
});

// Mock secure storage
jest.mock('../secureStorage', () => ({
  saveAuthToken: jest.fn().mockResolvedValue(undefined),
  saveRefreshToken: jest.fn().mockResolvedValue(undefined),
  saveSessionMetadata: jest.fn().mockResolvedValue(undefined),
  clearSessionStorage: jest.fn().mockResolvedValue(undefined),
}));

import { signUp, signIn, signOut, signInWithGoogle, signInWithApple, getCurrentUser } from '../auth';
import { mockSupabase } from '../../__mocks__/supabase';
import * as secureStorage from '../secureStorage';

describe('Auth Service', () => {
  beforeEach(() => {
    mockSupabase.reset();
    jest.clearAllMocks();
  });

  describe('signUp', () => {
    it('should successfully sign up a new user', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        user_metadata: { username: 'testuser' },
      };

      const mockSession = {
        user: mockUser,
        access_token: 'access-token',
        refresh_token: 'refresh-token',
        expires_at: Date.now() + 3600000,
      };

      // Mock successful auth signup
      mockSupabase.mockAuthResponse('signUp', {
        data: { user: mockUser, session: mockSession },
        error: null,
      });

      // Mock successful profile creation
      mockSupabase.mockQueryResponse('users', 'insert', {
        data: { id: 'user-123', email: 'test@example.com', username: 'testuser' },
        error: null,
      });

      const result = await signUp({
        email: 'test@example.com',
        password: 'password123',
        username: 'testuser',
        displayName: 'Test User',
      });

      expect(result.error).toBeNull();
      expect(result.user).toBeDefined();
      expect(result.user?.email).toBe('test@example.com');
      expect(mockSupabase.auth.signUp).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
        options: {
          data: {
            username: 'testuser',
            display_name: 'Test User',
          },
        },
      });

      // Verify secure storage was called
      expect(secureStorage.saveAuthToken).toHaveBeenCalledWith('access-token');
      expect(secureStorage.saveRefreshToken).toHaveBeenCalledWith('refresh-token');
      expect(secureStorage.saveSessionMetadata).toHaveBeenCalledWith(mockSession);
    });

    it('should handle duplicate email error', async () => {
      const duplicateError = new Error('User already registered');
      mockSupabase.mockAuthResponse('signUp', {
        data: { user: null, session: null },
        error: duplicateError,
      });

      const result = await signUp({
        email: 'existing@example.com',
        password: 'password123',
        username: 'existinguser',
      });

      expect(result.error).toBe(duplicateError);
      expect(result.user).toBeNull();
    });

    it('should handle validation errors', async () => {
      const validationError = new Error('Password should be at least 6 characters');
      mockSupabase.mockAuthResponse('signUp', {
        data: { user: null, session: null },
        error: validationError,
      });

      const result = await signUp({
        email: 'test@example.com',
        password: '123',
        username: 'testuser',
      });

      expect(result.error).toBe(validationError);
      expect(result.user).toBeNull();
    });
  });

  describe('signIn', () => {
    it('should successfully sign in an existing user', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        user_metadata: { username: 'testuser' },
      };

      const mockSession = {
        user: mockUser,
        access_token: 'access-token',
        refresh_token: 'refresh-token',
        expires_at: Date.now() + 3600000,
      };

      // Mock successful auth signin
      mockSupabase.mockAuthResponse('signInWithPassword', {
        data: { user: mockUser, session: mockSession },
        error: null,
      });

      // Mock successful profile fetch
      mockSupabase.mockQueryResponse('users', 'select', {
        data: { id: 'user-123', email: 'test@example.com', username: 'testuser' },
        error: null,
      });

      const result = await signIn({
        email: 'test@example.com',
        password: 'password123',
      });

      expect(result.error).toBeNull();
      expect(result.user).toBeDefined();
      expect(result.user?.email).toBe('test@example.com');
      expect(mockSupabase.auth.signInWithPassword).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
      });

      // Verify secure storage was called
      expect(secureStorage.saveAuthToken).toHaveBeenCalledWith('access-token');
      expect(secureStorage.saveRefreshToken).toHaveBeenCalledWith('refresh-token');
      expect(secureStorage.saveSessionMetadata).toHaveBeenCalledWith(mockSession);
    });

    it('should handle invalid credentials', async () => {
      const invalidCredentialsError = new Error('Invalid login credentials');
      mockSupabase.mockAuthResponse('signInWithPassword', {
        data: { user: null, session: null },
        error: invalidCredentialsError,
      });

      const result = await signIn({
        email: 'test@example.com',
        password: 'wrongpassword',
      });

      expect(result.error).toBe(invalidCredentialsError);
      expect(result.user).toBeNull();
    });

    it('should handle missing user profile', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        user_metadata: { username: 'testuser' },
      };

      const mockSession = {
        user: mockUser,
        access_token: 'access-token',
        refresh_token: 'refresh-token',
        expires_at: Date.now() + 3600000,
      };

      // Mock successful auth but missing profile
      mockSupabase.mockAuthResponse('signInWithPassword', {
        data: { user: mockUser, session: mockSession },
        error: null,
      });

      // Mock profile fetch error
      mockSupabase.mockQueryResponse('users', 'select', {
        data: null,
        error: new Error('Profile not found'),
      });

      const result = await signIn({
        email: 'test@example.com',
        password: 'password123',
      });

      expect(result.error).toBeDefined();
      expect(result.user).toBeNull();
    });
  });

  describe('signInWithGoogle', () => {
    it('should successfully sign in with Google', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        user_metadata: { username: 'testuser' },
      };

      const mockSession = {
        user: mockUser,
        access_token: 'access-token',
        refresh_token: 'refresh-token',
        expires_at: Date.now() + 3600000,
      };

      // Mock Google Sign-In SDK
      const mockGoogleSignin = require('@react-native-google-signin/google-signin');
      mockGoogleSignin.GoogleSignin.signIn.mockResolvedValue({
        idToken: 'google-id-token',
        user: { name: 'Test User', email: 'test@example.com' },
      });

      // Mock successful Supabase auth
      mockSupabase.mockAuthResponse('signInWithIdToken', {
        data: { user: mockUser, session: mockSession },
        error: null,
      });

      // Mock successful profile fetch
      mockSupabase.mockQueryResponse('users', 'select', {
        data: { id: 'user-123', email: 'test@example.com', username: 'testuser' },
        error: null,
      });

      const result = await signInWithGoogle();

      expect(result.error).toBeNull();
      expect(result.user).toBeDefined();
      expect(mockSupabase.auth.signInWithIdToken).toHaveBeenCalledWith({
        provider: 'google',
        token: 'google-id-token',
      });

      // Verify secure storage was called for OAuth
      expect(secureStorage.saveAuthToken).toHaveBeenCalledWith('access-token');
      expect(secureStorage.saveRefreshToken).toHaveBeenCalledWith('refresh-token');
      expect(secureStorage.saveSessionMetadata).toHaveBeenCalledWith(mockSession);
    });

    it('should handle Google Sign-In failure', async () => {
      const mockGoogleSignin = require('@react-native-google-signin/google-signin');
      mockGoogleSignin.GoogleSignin.signIn.mockRejectedValue(new Error('Google Sign-In failed'));

      const result = await signInWithGoogle();

      expect(result.error).toBeDefined();
      expect(result.user).toBeNull();
    });

    it('should handle missing ID token', async () => {
      const mockGoogleSignin = require('@react-native-google-signin/google-signin');
      mockGoogleSignin.GoogleSignin.signIn.mockResolvedValue({
        idToken: null,
        user: { name: 'Test User', email: 'test@example.com' },
      });

      const result = await signInWithGoogle();

      expect(result.error).toBeDefined();
      expect(result.user).toBeNull();
    });
  });

  describe('signInWithApple', () => {
    it('should successfully sign in with Apple on iOS', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        user_metadata: { username: 'testuser' },
      };

      const mockSession = {
        user: mockUser,
        access_token: 'access-token',
        refresh_token: 'refresh-token',
        expires_at: Date.now() + 3600000,
      };

      // Mock Apple Authentication
      const mockAppleAuth = require('expo-apple-authentication');
      mockAppleAuth.AppleAuthentication.signInAsync.mockResolvedValue({
        identityToken: 'apple-identity-token',
        nonce: 'apple-nonce',
        fullName: { givenName: 'Test', familyName: 'User' },
      });

      // Mock successful Supabase auth
      mockSupabase.mockAuthResponse('signInWithIdToken', {
        data: { user: mockUser, session: mockSession },
        error: null,
      });

      // Mock successful profile fetch
      mockSupabase.mockQueryResponse('users', 'select', {
        data: { id: 'user-123', email: 'test@example.com', username: 'testuser' },
        error: null,
      });

      const result = await signInWithApple();

      expect(result.error).toBeNull();
      expect(result.user).toBeDefined();
      expect(mockSupabase.auth.signInWithIdToken).toHaveBeenCalledWith({
        provider: 'apple',
        token: 'apple-identity-token',
        nonce: 'apple-nonce',
      });

      // Verify secure storage was called for OAuth
      expect(secureStorage.saveAuthToken).toHaveBeenCalledWith('access-token');
      expect(secureStorage.saveRefreshToken).toHaveBeenCalledWith('refresh-token');
      expect(secureStorage.saveSessionMetadata).toHaveBeenCalledWith(mockSession);
    });

    it('should handle Apple Sign-In failure', async () => {
      const mockAppleAuth = require('expo-apple-authentication');
      mockAppleAuth.AppleAuthentication.signInAsync.mockRejectedValue(new Error('Apple Sign-In failed'));

      const result = await signInWithApple();

      expect(result.error).toBeDefined();
      expect(result.user).toBeNull();
    });
  });

  describe('signOut', () => {
    it('should successfully sign out user', async () => {
      mockSupabase.mockAuthResponse('signOut', {
        data: null,
        error: null,
      });

      const result = await signOut();

      expect(result.error).toBeNull();
      expect(mockSupabase.auth.signOut).toHaveBeenCalled();

      // Verify secure storage was cleared
      expect(secureStorage.clearSessionStorage).toHaveBeenCalled();
    });

    it('should handle sign out error', async () => {
      const signOutError = new Error('Sign out failed');
      mockSupabase.mockAuthResponse('signOut', {
        data: null,
        error: signOutError,
      });

      const result = await signOut();

      expect(result.error).toBe(signOutError);

      // Verify secure storage was still cleared even on error
      expect(secureStorage.clearSessionStorage).toHaveBeenCalled();
    });
  });

  describe('getCurrentUser', () => {
    it('should return current user when authenticated', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        username: 'testuser',
        display_name: 'Test User',
      };

      const mockSession = {
        user: {
          id: 'user-123',
          email: 'test@example.com',
        },
        access_token: 'access-token',
        refresh_token: 'refresh-token',
        expires_at: Date.now() / 1000 + 3600,
        expires_in: 3600,
        token_type: 'bearer',
      };

      mockSupabase.mockAuthResponse('getSession', {
        data: { session: mockSession },
        error: null,
      });

      mockSupabase.mockQueryResponse('users', 'select', {
        data: mockUser,
        error: null,
      });

      const result = await getCurrentUser();

      expect(result.user).toEqual(mockUser);
      expect(result.error).toBeNull();
    });

    it('should handle user not found', async () => {
      const mockSession = {
        user: {
          id: 'user-123',
          email: 'test@example.com',
        },
        access_token: 'access-token',
        refresh_token: 'refresh-token',
        expires_at: Date.now() / 1000 + 3600,
        expires_in: 3600,
        token_type: 'bearer',
      };

      mockSupabase.mockAuthResponse('getSession', {
        data: { session: mockSession },
        error: null,
      });

      mockSupabase.mockQueryResponse('users', 'select', {
        data: null,
        error: new Error('User not found'),
      });

      const result = await getCurrentUser();

      expect(result.user).toBeNull();
      expect(result.error).toBeDefined();
    });
  });
});
