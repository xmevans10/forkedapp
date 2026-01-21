/**
 * Authentication Service
 * 
 * ✨ SUPABASE-NATIVE OAUTH:
 * - Google OAuth via supabase.auth.signInWithOAuth()
 * - Apple OAuth via expo-apple-authentication
 * - Email/password authentication
 * 
 * ⚠️ SECURITY: Never log URLs with tokens or authentication details
 * Uses redacting logger for all output
 */

import { supabase } from './supabase';
import * as WebBrowser from 'expo-web-browser';
import { makeRedirectUri } from 'expo-auth-session';
import * as QueryParams from 'expo-auth-session/build/QueryParams';
import type { User, UserUpdate } from '../types';
import type { Session } from '@supabase/supabase-js';
import {
  saveAuthToken,
  saveRefreshToken,
  saveSessionMetadata,
  clearSessionStorage,
} from './secureStorage';
import { log, logSafeUserId } from '@lib/logger';
import { captureException } from '@services/sentry';

// Initialize WebBrowser for OAuth
WebBrowser.maybeCompleteAuthSession();

// Deep link redirect URI
const redirectTo = makeRedirectUri({
  scheme: 'forked',
  path: 'auth/callback',
});

// Safe logging: do not log the actual URI (contains scheme info)
log.info('OAuth redirect configured');

// ============================================================================
// TYPES
// ============================================================================

export interface SignUpCredentials {
  email: string;
  password: string;
  username?: string;
  displayName?: string;
}

export interface SignInCredentials {
  email: string;
  password: string;
}

export interface AuthResponse {
  user: User | null;
  error: Error | null;
}

// OAuth callback is handled by callback screen

// ============================================================================
// SESSION PERSISTENCE
// ============================================================================

const persistSessionCredentials = async (session: Session | null | undefined) => {
  if (!session) {
    return;
  }

  await Promise.allSettled([
    saveAuthToken(session.access_token),
    session.refresh_token ? saveRefreshToken(session.refresh_token) : Promise.resolve(),
    saveSessionMetadata(session),
  ]);
};

// ============================================================================
// GOOGLE OAUTH
// ============================================================================

/**
 * Sign in with Google using Supabase OAuth
 * Opens browser, handles OAuth flow, and processes callback URL directly
 */
export async function signInWithGoogle(): Promise<{ error: Error | null }> {
  log.info('google_oauth_initiated');
  
  try {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        skipBrowserRedirect: true,
        queryParams: {
          // Customize the app name shown in Google's OAuth consent screen
          // Note: The app name shown in the consent screen ("sign in to Forked") is controlled by:
          // 1. Google Cloud Console > OAuth consent screen > Application name (should be set to "Forked")
          // 2. Supabase Dashboard > Authentication > Providers > Google (manages the OAuth client)
          // The Google OAuth client used by Supabase must have its consent screen configured in Google Cloud Console
          prompt: 'select_account',
        },
      },
    });

    if (error) {
      log.error('google_oauth_failed', { code: error.name });
      return { error };
    }
    
    if (!data?.url) {
      log.error('google_oauth_no_url');
      return { error: new Error('No OAuth URL returned from Supabase') };
    }

    // Force Google to show account selection screen (even if already logged in)
    const oauthUrl = new URL(data.url);
    oauthUrl.searchParams.set('prompt', 'select_account');
    const modifiedUrl = oauthUrl.toString();
    
    // Use openAuthSessionAsync - it handles redirects and returns the callback URL
    const result = await WebBrowser.openAuthSessionAsync(modifiedUrl, redirectTo);

    if (result.type === 'cancel' || result.type === 'dismiss') {
      log.info('google_oauth_cancelled');
      return { error: new Error('Sign in cancelled') };
    }

    if (result.type !== 'success') {
      log.error('google_oauth_failed', { reason: result.type });
      return { error: new Error('Auth flow failed') };
    }

    // Process callback URL directly - we have it from the browser result
    if (!result.url) {
      log.error('google_oauth_no_callback_url');
      return { error: new Error('No callback URL received') };
    }

    try {
      // Process the OAuth callback to create session
      const callbackResult = await handleOAuthCallback(result.url);
      
      if (callbackResult.error) {
        log.error('google_oauth_callback_failed', { code: callbackResult.error.name });
        return { error: callbackResult.error };
      }

      if (!callbackResult.user) {
        log.error('google_oauth_no_user');
        return { error: new Error('Failed to create user session') };
      }

      log.info('google_oauth_success', { uid: logSafeUserId(callbackResult.user.id) });
      
      // Explicitly update auth store state to ensure isAuthenticated becomes true
      // This is a fallback in case the onAuthStateChange listener has issues
      const { useAuthStore } = await import('@stores/authStore');
      const authStore = useAuthStore.getState();
      
      // Get the current session
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        authStore.setUser(callbackResult.user);
        authStore.setSession(session);
        // Force isAuthenticated to true
        authStore.setLoading(false);
      }
      
      // Session is created, auth state change listener will also handle navigation
      return { error: null };
    } catch (error: any) {
      log.error('google_oauth_exception', { code: error.name });
      
      // Report to Sentry with context
      if (error instanceof Error) {
        captureException(error, {
          authFlow: 'google_oauth',
          operation: 'signInWithGoogle',
          errorCode: error.name,
        });
      }
      
      return { error: error as Error };
    }
  } catch (error: any) {
    log.error('google_oauth_exception', { code: error.name });
    
    // Report to Sentry with context
    if (error instanceof Error) {
      captureException(error, {
        authFlow: 'google_oauth',
        operation: 'signInWithGoogle',
        errorCode: error.name,
      });
    }
    
    return { error: error as Error };
  }
}

// ============================================================================
// OAUTH FLOW (Shared by Apple OAuth on Android)
// ============================================================================

/**
 * Parse OAuth callback URL and create session
 * Supports both hash-based tokens and PKCE code exchange
 * 
 * ⚠️ SECURITY: Never log the URL or token details
 */
export async function createSessionFromUrl(url: string): Promise<Session | null> {
  try {
    const { params, errorCode } = QueryParams.getQueryParams(url);
    
    if (errorCode) {
      log.error('oauth_error_code', { code: errorCode });
      throw new Error(errorCode);
    }

    const error = params['error'] as string | undefined;
    const errorDescription = params['error_description'] as string | undefined;
    const accessToken = params['access_token'] as string | undefined;
    const refreshToken = params['refresh_token'] as string | undefined;
    const code = params['code'] as string | undefined;
    
    if (error) {
      log.error('oauth_error_param', { code: error });
      throw new Error(errorDescription || error);
    }

    // Path 1: Hash-based tokens (implicit flow)
    if (accessToken) {
      const { data, error: setSessionError } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken || '',
      });

      if (setSessionError) {
        log.error('oauth_session_set_failed', { code: setSessionError.name });
        throw setSessionError;
      }
      
      log.info('oauth_session_created', { method: 'implicit_flow' });
      return data?.session || null;
    }

    // Path 2: PKCE code exchange
    if (code) {
      const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
      
      if (exchangeError) {
        log.error('oauth_code_exchange_failed', { code: exchangeError.name });
        throw exchangeError;
      }
      
      log.info('oauth_session_created', { method: 'pkce_flow' });
      return data?.session || null;
    }

    log.warn('oauth_no_tokens_found');
    return null;
  } catch (err: any) {
    log.error('oauth_session_creation_failed', { code: err?.name });
    
    // Report to Sentry with context
    if (err instanceof Error) {
      captureException(err, {
        authFlow: 'oauth',
        operation: 'createSessionFromUrl',
        errorCode: err.name,
      });
    }
    
    throw err;
  }
}


// ============================================================================
// EMAIL AUTH (existing)
// ============================================================================

export const signUp = async ({
  email,
  password,
  username,
  displayName,
}: SignUpCredentials): Promise<AuthResponse> => {
  try {
    const generateTempHandle = (): string => {
      const id = Math.random().toString(36).slice(2, 6);
      return `cook-${id}`;
    };

    const finalUsername =
      username && username.trim() ? username.trim() : generateTempHandle();

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username: finalUsername,
          display_name: displayName || email.split('@')[0],
        },
      },
    });

    if (authError) {
      return { user: null, error: authError };
    }

    if (!authData.user) {
      return { user: null, error: new Error('User creation failed') };
    }

    await persistSessionCredentials(authData.session);

    await new Promise((resolve) => setTimeout(resolve, 1000));

    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', authData.user.id)
      .single();

    if (userError) {
      console.error('Error fetching user profile:', userError);
      return { user: null, error: userError };
    }

    return { user: userData, error: null };
  } catch (error) {
    console.error('Signup error:', error);
    return { user: null, error: error as Error };
  }
};

export const signIn = async ({
  email,
  password,
}: SignInCredentials): Promise<AuthResponse> => {
  try {
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (authError) {
      return { user: null, error: authError };
    }

    if (!authData.user) {
      return { user: null, error: new Error('Sign in failed') };
    }

    await persistSessionCredentials(authData.session);

    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', authData.user.id)
      .single();

    if (userError) {
      console.error('Error fetching user profile:', userError);
      return { user: null, error: userError };
    }

    return { user: userData, error: null };
  } catch (error) {
    console.error('Sign in error:', error);
    return { user: null, error: error as Error };
  }
};

export const signOut = async (): Promise<{ error: Error | null }> => {
  try {
    const { error } = await supabase.auth.signOut();
    await clearSessionStorage();

    if (error) {
      return { error };
    }

    return { error: null };
  } catch (error) {
    console.error('Sign out error:', error);
    await clearSessionStorage();
    return { error: error as Error };
  }
};

export const getCurrentUser = async (): Promise<AuthResponse> => {
  console.log('🔍 [getCurrentUser] Starting...');
  try {
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    
    console.log('🔍 [getCurrentUser] getSession result:', {
      hasSession: !!session,
      hasUser: !!session?.user,
      userId: session?.user?.id,
      error: sessionError?.message,
    });

    if (sessionError) {
      console.error('❌ [getCurrentUser] Session error:', sessionError);
      return { user: null, error: sessionError };
    }

    if (!session?.user) {
      console.warn('⚠️ [getCurrentUser] No session or user');
      return { user: null, error: null };
    }

    console.log('🔍 [getCurrentUser] Fetching user profile from database...');
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', session.user.id)
      .single();

    console.log('🔍 [getCurrentUser] User profile query result:', {
      hasUser: !!userData,
      userId: userData?.id,
      error: userError?.message,
      errorCode: userError?.code,
    });

    if (userError) {
      console.error('❌ [getCurrentUser] Error fetching user profile:', userError);
      return { user: null, error: userError };
    }

    console.log('✅ [getCurrentUser] Successfully returning user:', userData.id);
    return { user: userData, error: null };
  } catch (error) {
    console.error('🔥 [getCurrentUser] Exception:', error);
    return { user: null, error: error as Error };
  }
};

export const updateProfile = async (
  userId: string,
  updates: UserUpdate
): Promise<AuthResponse> => {
  try {
    const { data, error } = await supabase
      .from('users')
      .update(updates)
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      console.error('Error updating profile:', error);
      return { user: null, error };
    }

    return { user: data, error: null };
  } catch (error) {
    console.error('Update profile error:', error);
    return { user: null, error: error as Error };
  }
};

export const updateEmail = async (newEmail: string): Promise<{ error: Error | null }> => {
  try {
    const { error } = await supabase.auth.updateUser({
      email: newEmail,
    });

    if (error) {
      return { error };
    }

    return { error: null };
  } catch (error) {
    console.error('Update email error:', error);
    return { error: error as Error };
  }
};

export const updatePassword = async (newPassword: string): Promise<{ error: Error | null }> => {
  try {
    if (!newPassword || newPassword.length < 6) {
      return { error: new Error('Password must be at least 6 characters') };
    }

    const { data, error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      if (error.message?.includes('same')) {
        return { error: new Error('New password must differ from current') };
      } else if (error.message?.includes('weak')) {
        return { error: new Error('Password is too weak') };
      }
      return { error };
    }

    const session = (data as any).session;
    if (session) {
      await persistSessionCredentials(session);
    }

    return { error: null };
  } catch (error) {
    console.error('Update password error:', error);
    return { error: error as Error };
  }
};

export const resetPassword = async (email: string): Promise<{ error: Error | null }> => {
  try {
    const redirectTo = makeRedirectUri({
      scheme: 'forked',
      path: 'reset-password',
    });

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo,
    });

    if (error) {
      return { error };
    }

    return { error: null };
  } catch (error) {
    console.error('Reset password error:', error);
    return { error: error as Error };
  }
};

export const sendOTP = async (email: string): Promise<{ error: Error | null }> => {
  try {
    const redirectTo = makeRedirectUri({
      scheme: 'forked',
      path: 'auth/callback',
    });

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: redirectTo,
      },
    });

    if (error) {
      return { error };
    }

    return { error: null };
  } catch (error) {
    console.error('Send OTP error:', error);
    return { error: error as Error };
  }
};

export const verifyOTP = async (email: string, token: string): Promise<AuthResponse> => {
  try {
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token,
      type: 'email',
    });

    if (error) {
      return { user: null, error };
    }

    if (!data.user) {
      return { user: null, error: new Error('OTP verification failed') };
    }

    const session = (data as any).session;
    if (!session) {
      return { user: null, error: new Error('Failed to create session') };
    }

    await persistSessionCredentials(session);

    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', data.user.id)
      .single();

    if (userError && userError.code !== 'PGRST116') {
      console.error('Error fetching user profile:', userError);
      return { user: null, error: userError };
    }

    if (!userData) {
      const newUser = await createOAuthUserProfile(
        data.user.id,
        data.user.email || email,
        null,
        null
      );
      
      if (newUser.user && session) {
        await persistSessionCredentials(session);
      }
      
      return newUser;
    }

    return { user: userData, error: null };
  } catch (error) {
    console.error('Verify OTP error:', error);
    return { user: null, error: error as Error };
  }
};

// ============================================================================
// REAUTHENTICATION (2FA for sensitive actions)
// ============================================================================

/**
 * Request reauthentication via email OTP
 * Triggers Supabase to send a 6-digit code to the user's email
 * Used before sensitive actions like password change or account deletion
 */
export const requestReauthentication = async (): Promise<{ error: Error | null }> => {
  try {
    const { error } = await supabase.auth.reauthenticate();

    if (error) {
      console.error('Reauthentication request error:', error);
      return { error };
    }

    return { error: null };
  } catch (error) {
    console.error('Request reauthentication error:', error);
    return { error: error as Error };
  }
};

/**
 * Verify reauthentication OTP code
 * Returns success if the code is valid
 */
export const verifyReauthentication = async (token: string): Promise<{ error: Error | null }> => {
  try {
    const { data: { user }, error } = await supabase.auth.verifyOtp({
      type: 'email',
      token,
    });

    if (error) {
      console.error('Reauthentication verification error:', error);
      return { error };
    }

    if (!user) {
      return { error: new Error('Reauthentication failed') };
    }

    return { error: null };
  } catch (error) {
    console.error('Verify reauthentication error:', error);
    return { error: error as Error };
  }
};

export const deleteAccount = async (userId: string): Promise<{ error: Error | null }> => {
  try {
    const { error: profileError } = await supabase
      .from('users')
      .delete()
      .eq('id', userId);

    if (profileError) {
      console.error('Error deleting user profile:', profileError);
      return { error: profileError };
    }

    await signOut();
    return { error: null };
  } catch (error) {
    console.error('Delete account error:', error);
    return { error: error as Error };
  }
};

// ============================================================================
// APPLE OAUTH (existing)
// ============================================================================

import * as AppleAuthentication from 'expo-apple-authentication';
import { Platform } from 'react-native';

export const signInWithApple = async (): Promise<AuthResponse> => {
  try {
    if (Platform.OS === 'ios') {
      let credential;
      try {
        credential = await AppleAuthentication.signInAsync({
          requestedScopes: [
            AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
            AppleAuthentication.AppleAuthenticationScope.EMAIL,
          ],
        });
      } catch (appleError: any) {
        if (appleError.code === 'ERR_CANCELED') {
          return { user: null, error: new Error('Sign in cancelled') };
        } else if (appleError.code === 'ERR_INVALID_RESPONSE') {
          return { user: null, error: new Error('Invalid response from Apple') };
        } else if (appleError.code === 'ERR_NOT_AVAILABLE') {
          return { user: null, error: new Error('Apple Sign In not available') };
        }
        throw appleError;
      }

      if (!credential.identityToken) {
        return { user: null, error: new Error('No identity token from Apple') };
      }

      const signInOptions: { provider: 'apple'; token: string; nonce?: string } = {
        provider: 'apple',
        token: credential.identityToken,
      };

      if ('nonce' in credential && typeof credential.nonce === 'string') {
        signInOptions.nonce = credential.nonce;
      }

      const { data, error } = await supabase.auth.signInWithIdToken(signInOptions);

      if (error) {
        console.error('Apple OAuth error:', error);
        if (error.message?.includes('email')) {
          return { user: null, error: new Error('Apple ID needs email') };
        }
        return { user: null, error };
      }

      if (!data.user) {
        return { user: null, error: new Error('Apple sign in failed') };
      }

      if (!data.session) {
        return { user: null, error: new Error('Failed to create session') };
      }

      await persistSessionCredentials(data.session);

      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('*')
        .eq('id', data.user.id)
        .single();

      if (userError && userError.code !== 'PGRST116') {
        console.error('Error fetching user profile:', userError);
        return { user: null, error: userError };
      }

      if (!userData) {
        const newUser = await createOAuthUserProfile(
          data.user.id,
          data.user.email || credential.email || '',
          credential.fullName?.givenName || credential.fullName?.familyName || null,
          null
        );
        
        if (newUser.user && data.session) {
          await persistSessionCredentials(data.session);
        }
        
        return newUser;
      }

      return { user: userData, error: null };
    } else {
      // Android web-based flow
      const redirectUrl = makeRedirectUri({
        scheme: 'forked',
        path: 'auth/callback',
      });

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'apple',
        options: {
          redirectTo: redirectUrl,
          skipBrowserRedirect: true,
        },
      });

      if (error) {
        console.error('Apple OAuth error:', error);
        return { user: null, error };
      }

      if (!data?.url) {
        return { user: null, error: new Error('No OAuth URL returned') };
      }

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectUrl);

      if (result.type === 'success' && result.url) {
        const callbackResult = await handleOAuthCallback(result.url);
        
        if (callbackResult.user) {
          const { data: { session } } = await supabase.auth.getSession();
          if (session) {
            await persistSessionCredentials(session);
          }
        }
        
        return callbackResult;
      } else if (result.type === 'cancel') {
        return { user: null, error: new Error('Sign in cancelled') };
      }

      return { user: null, error: new Error('Auth flow failed') };
    }
  } catch (error: any) {
    console.error('Sign in with Apple error:', error);
    
    if (error.code === 'ERR_CANCELED' || error.message?.includes('cancel')) {
      return { user: null, error: new Error('Sign in cancelled') };
    } else if (error.code === 'ERR_NOT_AVAILABLE') {
      return { user: null, error: new Error('Apple Sign In not available') };
    } else if (error.message?.includes('network')) {
      return { user: null, error: new Error('Network error') };
    }
    
    return { user: null, error: error as Error };
  }
};

export async function handleOAuthCallback(url: string): Promise<AuthResponse> {
  // ⚠️ Do NOT log the URL - it contains tokens and OAuth parameters
  log.info('oauth_callback_received');
  
  try {
    const session = await createSessionFromUrl(url);

    if (!session) {
      // No session from URL, check if there's an existing session
      const { data: { session: existingSession }, error: sessionError } = await supabase.auth.getSession();

      if (sessionError) {
        log.error('oauth_get_session_failed', { code: sessionError.name });
        return { user: null, error: sessionError };
      }

      if (!existingSession?.user) {
        log.error('oauth_no_session_found');
        return { user: null, error: new Error('No session found') };
      }

      await persistSessionCredentials(existingSession);
      
      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('*')
        .eq('id', existingSession.user.id)
        .single();

      if (userError && userError.code !== 'PGRST116') {
        return { user: null, error: userError };
      }

      if (!userData) {
        return await createOAuthUserProfile(
          existingSession.user.id,
          existingSession.user.email || '',
          existingSession.user.user_metadata?.full_name,
          existingSession.user.user_metadata?.avatar_url
        );
      }

      return { user: userData, error: null };
    }

    if (!session.user) {
      log.error('oauth_session_no_user');
      return { user: null, error: new Error('No user in session') };
    }

    await persistSessionCredentials(session);

    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', session.user.id)
      .single();

    if (userError && userError.code !== 'PGRST116') {
      return { user: null, error: userError };
    }

    if (!userData) {
      const newUser = await createOAuthUserProfile(
        session.user.id,
        session.user.email || '',
        session.user.user_metadata?.full_name,
        session.user.user_metadata?.avatar_url
      );
      log.info('oauth_new_profile_created', { uid: logSafeUserId(session.user.id) });
      return newUser;
    }

    log.info('oauth_callback_success', { uid: logSafeUserId(userData.id) });
    return { user: userData, error: null };
  } catch (error) {
    log.error('oauth_callback_exception', { code: (error as any)?.name });
    
    // Report to Sentry with context
    if (error instanceof Error) {
      captureException(error, {
        authFlow: 'oauth',
        operation: 'handleOAuthCallback',
        errorCode: (error as any)?.name,
      });
    }
    
    return { user: null, error: error as Error };
  }
}

// ============================================================================
// HELPERS
// ============================================================================

async function createOAuthUserProfile(
  userId: string,
  email: string,
  displayName: string | null,
  avatarUrl: string | null
): Promise<AuthResponse> {
  try {
    const username = email
      .split('@')[0]
      .replace(/[^a-zA-Z0-9_]/g, '_')
      .substring(0, 20);

    const { data, error } = await supabase
      .from('users')
      .insert({
        id: userId,
        email,
        username,
        display_name: displayName || username,
        avatar_url: avatarUrl,
        bio: null,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating OAuth profile:', error);
      return { user: null, error };
    }

    return { user: data, error: null };
  } catch (error) {
    console.error('Create OAuth profile error:', error);
    return { user: null, error: error as Error };
  }
}
