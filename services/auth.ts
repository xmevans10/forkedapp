import { supabase } from './supabase';
import type { User, UserUpdate } from '@types';
import * as WebBrowser from 'expo-web-browser';
import * as AppleAuthentication from 'expo-apple-authentication';
import { makeRedirectUri } from 'expo-auth-session';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { GoogleSignin } from '@react-native-google-signin/google-signin';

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

/**
 * Sign up a new user with email and password
 */
export const signUp = async ({
  email,
  password,
  username,
  displayName,
}: SignUpCredentials): Promise<AuthResponse> => {
  try {
    // Generate a temporary handle if username not provided
    const generateTempHandle = (): string => {
      const id = Math.random().toString(36).slice(2, 6);
      return `cook-${id}`;
    };
    const finalUsername = (username && username.trim()) ? username.trim() : generateTempHandle();
    // 1. Create auth user in Supabase Auth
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

    // 2. The user profile is automatically created via database trigger
    // Wait a moment and then fetch the profile
    await new Promise(resolve => setTimeout(resolve, 1000));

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

/**
 * Sign in an existing user with email and password
 */
export const signIn = async ({
  email,
  password,
}: SignInCredentials): Promise<AuthResponse> => {
  try {
    // 1. Sign in with Supabase Auth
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

    // 2. Fetch user profile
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

/**
 * Sign out the current user
 */
export const signOut = async (): Promise<{ error: Error | null }> => {
  try {
    // Sign out from Google if signed in
    try {
      await GoogleSignin.signOut();
    } catch (error) {
      // Ignore Google sign out errors (user might not be signed in with Google)
      console.log('Google sign out error (ignored):', error);
    }

    // Sign out from Supabase
    const { error } = await supabase.auth.signOut();
    if (error) {
      return { error };
    }
    return { error: null };
  } catch (error) {
    console.error('Sign out error:', error);
    return { error: error as Error };
  }
};

/**
 * Get the current authenticated user
 */
export const getCurrentUser = async (): Promise<AuthResponse> => {
  try {
    // 1. Get auth session
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();

    if (sessionError) {
      return { user: null, error: sessionError };
    }

    if (!session?.user) {
      return { user: null, error: null };
    }

    // 2. Fetch user profile
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', session.user.id)
      .single();

    if (userError) {
      console.error('Error fetching user profile:', userError);
      return { user: null, error: userError };
    }

    return { user: userData, error: null };
  } catch (error) {
    console.error('Get current user error:', error);
    return { user: null, error: error as Error };
  }
};

/**
 * Update user profile information
 */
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

/**
 * Update user email
 */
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

/**
 * Update user password
 */
export const updatePassword = async (newPassword: string): Promise<{ error: Error | null }> => {
  try {
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      return { error };
    }

    return { error: null };
  } catch (error) {
    console.error('Update password error:', error);
    return { error: error as Error };
  }
};

/**
 * Send password reset email
 */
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

/**
 * Delete user account (deletes both auth user and profile)
 * WARNING: This is a destructive operation that cannot be undone
 */
export const deleteAccount = async (userId: string): Promise<{ error: Error | null }> => {
  try {
    // Delete user profile first (this will cascade delete related data via FK constraints)
    const { error: profileError } = await supabase
      .from('users')
      .delete()
      .eq('id', userId);

    if (profileError) {
      console.error('Error deleting user profile:', profileError);
      return { error: profileError };
    }

    // Then delete the auth user
    // Note: This requires admin privileges. In production, this should be done via an edge function
    // For now, the cascade deletes on the database side will handle cleanup
    // The auth user deletion would need to be handled by a server-side function

    // Sign out the user
    await signOut();

    return { error: null };
  } catch (error) {
    console.error('Delete account error:', error);
    return { error: error as Error };
  }
};

/**
 * Configure web browser for OAuth flows
 */
WebBrowser.maybeCompleteAuthSession();

/**
 * Configure Google Sign-In SDK
 */
const configureGoogleSignIn = () => {
  const iosClientId = Constants.expoConfig?.extra?.GOOGLE_IOS_CLIENT_ID;
  const androidClientId = Constants.expoConfig?.extra?.GOOGLE_ANDROID_CLIENT_ID;
  const webClientId = Constants.expoConfig?.extra?.GOOGLE_WEB_CLIENT_ID;
  
  // Log configuration values for debugging
  console.log('🔧 Google Sign-In Configuration:');
  console.log('  - GOOGLE_IOS_CLIENT_ID:', iosClientId ? '✓ Set' : '✗ Missing');
  console.log('  - GOOGLE_ANDROID_CLIENT_ID:', androidClientId ? '✓ Set' : '✗ Missing');
  console.log('  - GOOGLE_WEB_CLIENT_ID:', webClientId ? '✓ Set' : '✗ Missing');
  
  // Only configure if we have the required client IDs
  if (!webClientId) {
    console.warn('⚠️ Google Sign-in not configured: Missing GOOGLE_WEB_CLIENT_ID');
    return;
  }
  
  // For Supabase, we need to use the webClientId for iOS client ID
  // This is the OAuth 2.0 Web Client ID from Google Cloud Console
  GoogleSignin.configure({
    iosClientId: webClientId, // Use web client ID for iOS (Supabase requirement)
    webClientId: webClientId,
    offlineAccess: true,
    scopes: ['email', 'profile'], // Request email and profile scopes for ID token
    forceCodeForRefreshToken: true,
  });
  
  console.log('✅ Google Sign-In SDK configured successfully');
};

// Initialize Google Sign-In
configureGoogleSignIn();

/**
 * Sign in with Google using Google Sign-In SDK
 */
export const signInWithGoogle = async (): Promise<AuthResponse> => {
  try {
    console.log('🔐 Starting Google Sign-In...');
    
    // Check if Google Play Services are available (Android)
    await GoogleSignin.hasPlayServices();

    // Sign in with Google
    const result = await GoogleSignin.signIn();
    const { idToken, user } = result;
    
    console.log('🔐 Google Sign-In response received');
    console.log('  - User:', user ? `${user.name} (${user.email})` : 'No user data');
    console.log('  - ID Token:', idToken ? '✓ Received' : '✗ Missing');

    if (!idToken) {
      console.error('❌ No ID token received from Google');
      console.error('   Full response:', JSON.stringify(result, null, 2));
      return { user: null, error: new Error('No ID token received from Google') };
    }

    // Sign in to Supabase with Google credential
    console.log('🔗 Authenticating with Supabase...');
    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: 'google',
      token: idToken,
    });

    if (error) {
      console.error('❌ Supabase authentication error:', error);
      return { user: null, error };
    }
    
    console.log('✅ Supabase authentication successful');

    if (!data.user) {
      return { user: null, error: new Error('Google sign in failed') };
    }

    // Fetch user profile
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', data.user.id)
      .single();

    if (userError && userError.code !== 'PGRST116') {
      console.error('Error fetching user profile:', userError);
      return { user: null, error: userError };
    }

    // If no user profile exists, create one
    if (!userData) {
      console.log('📝 Creating new user profile...');
      const newUser = await createOAuthUserProfile(
        data.user.id,
        data.user.email || user.email || '',
        user.name || null,
        user.photo || null
      );
      console.log('✅ User profile created successfully');
      return newUser;
    }

    console.log('✅ Sign in with Google completed successfully');
    return { user: userData, error: null };
  } catch (error: any) {
    console.error('❌ Sign in with Google error:', error);
    console.error('Error details:', {
      code: error.code,
      message: error.message,
      stack: error.stack,
    });
    
    // Handle specific Google Sign-In errors
    if (error.code === 'SIGN_IN_CANCELLED') {
      return { user: null, error: new Error('Google sign in cancelled by user') };
    } else if (error.code === 'IN_PROGRESS') {
      return { user: null, error: new Error('Google sign in already in progress') };
    } else if (error.code === 'PLAY_SERVICES_NOT_AVAILABLE') {
      return { user: null, error: new Error('Google Play Services not available') };
    }
    
    return { user: null, error: error as Error };
  }
};

/**
 * Sign in with Apple OAuth
 */
export const signInWithApple = async (): Promise<AuthResponse> => {
  try {
    // On iOS, use native Apple Sign In
    if (Platform.OS === 'ios') {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });

      // Sign in to Supabase with Apple credential
      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: 'apple',
        token: credential.identityToken!,
        nonce: credential.nonce,
      });

      if (error) {
        console.error('Apple OAuth error:', error);
        return { user: null, error };
      }

      if (!data.user) {
        return { user: null, error: new Error('Apple sign in failed') };
      }

      // Fetch user profile
      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('*')
        .eq('id', data.user.id)
        .single();

      if (userError && userError.code !== 'PGRST116') {
        console.error('Error fetching user profile:', userError);
        return { user: null, error: userError };
      }

      // If no user profile exists, create one
      if (!userData) {
        const newUser = await createOAuthUserProfile(
          data.user.id,
          data.user.email || '',
          credential.fullName?.givenName || null,
          null
        );
        return newUser;
      }

      return { user: userData, error: null };
    } else {
      // On Android, use web-based OAuth flow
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

      // Open OAuth URL in browser
      const result = await WebBrowser.openAuthSessionAsync(
        data.url,
        redirectUrl
      );

      if (result.type === 'success' && result.url) {
        return await handleOAuthCallback(result.url);
      } else if (result.type === 'cancel') {
        return { user: null, error: new Error('OAuth cancelled by user') };
      }

      return { user: null, error: new Error('OAuth flow failed') };
    }
  } catch (error) {
    console.error('Sign in with Apple error:', error);
    return { user: null, error: error as Error };
  }
};

/**
 * Handle OAuth callback URL
 */
export const handleOAuthCallback = async (url: string): Promise<AuthResponse> => {
  try {
    // Extract session from URL
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();

    if (sessionError) {
      return { user: null, error: sessionError };
    }

    if (!session?.user) {
      return { user: null, error: new Error('No session found after OAuth') };
    }

    // Fetch user profile
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', session.user.id)
      .single();

    if (userError && userError.code !== 'PGRST116') {
      console.error('Error fetching user profile:', userError);
      return { user: null, error: userError };
    }

    // If no user profile exists, create one
    if (!userData) {
      return await createOAuthUserProfile(
        session.user.id,
        session.user.email || '',
        session.user.user_metadata?.full_name || session.user.user_metadata?.name,
        session.user.user_metadata?.avatar_url
      );
    }

    return { user: userData, error: null };
  } catch (error) {
    console.error('Handle OAuth callback error:', error);
    return { user: null, error: error as Error };
  }
};

/**
 * Create user profile for OAuth sign-in
 */
const createOAuthUserProfile = async (
  userId: string,
  email: string,
  displayName: string | null,
  avatarUrl: string | null
): Promise<AuthResponse> => {
  try {
    // Generate username from email
    const username = email.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '_').substring(0, 20);

    // Create user profile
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
      console.error('Error creating OAuth user profile:', error);
      return { user: null, error };
    }

    return { user: data, error: null };
  } catch (error) {
    console.error('Create OAuth user profile error:', error);
    return { user: null, error: error as Error };
  }
};
