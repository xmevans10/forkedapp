import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase, validateSchemaHealth } from '@services/supabase';
import * as authService from '@services/auth';
import * as userService from '@services/user';
import { setSentryUser, clearSentryUser } from '@services/sentry';
import type { User } from '@types';
import type { Session } from '@supabase/supabase-js';
import { logTelemetry } from '@utils/telemetry';
import { 
  saveAuthToken, 
  saveRefreshToken, 
  saveSessionMetadata, 
  clearSessionStorage 
} from '@services/secureStorage';

const SESSION_KEY = 'auth-session';

/**
 * Trim session object to fit within SecureStore 2KB limit
 * Only stores essential tokens, discards verbose metadata
 */
const trimSessionForStorage = (session: Session): any => {
  return {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_at: session.expires_at,
    expires_in: session.expires_in,
    token_type: session.token_type,
    // Omit: user object (can be refetched), provider metadata, etc.
  };
};

const persistSessionSecurely = async (session: Session) => {
  await Promise.allSettled([
    saveSessionMetadata(session),
    saveAuthToken(session.access_token),
    session.refresh_token ? saveRefreshToken(session.refresh_token) : Promise.resolve(),
  ]);

  const trimmedSession = trimSessionForStorage(session);
  const sessionStr = JSON.stringify(trimmedSession);
  const sessionSizeKB = new TextEncoder().encode(sessionStr).length / 1024;

  if (sessionSizeKB > 1.5) {
    console.warn(
      `[Auth Store] Trimmed session payload is ${sessionSizeKB.toFixed(
        2
      )} KB (approaching 2 KB SecureStore limit)`
    );
    logTelemetry('securestore_payload_warning', { size_kb: sessionSizeKB, trimmed: true });
  }

  await SecureStore.setItemAsync(SESSION_KEY, sessionStr);
};

interface AuthState {
  // State
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isInitialized: boolean;
  schemaHealthError: string | null;
  hasCompletedOnboarding: boolean;
  isPro: boolean;
  isTrial: boolean;
  subscriptionExpiry: Date | null;
  lastSubscriptionSyncAt: number | null;

  // Actions
  initialize: () => Promise<void>;
  signUp: (email: string, password: string, username?: string, displayName?: string) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signInWithGoogle: () => Promise<{ error: Error | null }>;
  signInWithApple: () => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  updateUser: (updates: Partial<User>) => Promise<{ error: Error | null }>;
  completeOnboarding: () => Promise<{ error: Error | null }>;
  setUser: (user: User | null) => void;
  setSession: (session: Session | null) => void;
  setLoading: (isLoading: boolean) => void;
  setHasCompletedOnboarding: (completed: boolean) => void;
  setProStatus: (isPro: boolean, expiry?: Date | null, isTrial?: boolean) => void;
  updateSubscriptionStatus: (isPro: boolean, expiry?: Date | null, isTrial?: boolean) => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  // Initial state
  user: null,
  session: null,
  isLoading: true,
  isAuthenticated: false,
  isInitialized: false,
  schemaHealthError: null,
  hasCompletedOnboarding: false,
  isPro: false,
  isTrial: false,
  subscriptionExpiry: null,
  lastSubscriptionSyncAt: null,

  // Initialize: Load session and set up auth listener
  initialize: async () => {
    try {
      set({ isLoading: true });

      // 1. Validate schema health
      const schemaHealth = await validateSchemaHealth();
      if (!schemaHealth.valid) {
        console.error('[Auth Store] Schema validation failed:', schemaHealth.error);
        set({ 
          schemaHealthError: schemaHealth.error || 'Schema validation failed',
          isLoading: false, 
          isInitialized: true 
        });
        // Continue initialization but surface the error
      }

      // 2. Get current session from Supabase
      let { data: { session }, error: sessionError } = await supabase.auth.getSession();

      // If Supabase doesn't have a session, try to restore from SecureStore
      if (!session && !sessionError) {
        try {
          const storedSessionStr = await SecureStore.getItemAsync(SESSION_KEY);
          if (storedSessionStr) {
            const storedSession = JSON.parse(storedSessionStr);
            // Try to restore session using refresh token
            if (storedSession.refresh_token) {
              const { data: refreshedSession, error: refreshError } = await supabase.auth.refreshSession({
                refresh_token: storedSession.refresh_token,
              });
              
              if (!refreshError && refreshedSession?.session) {
                session = refreshedSession.session;
                console.log('[Auth Store] Restored session from SecureStore');
              } else {
                console.warn('[Auth Store] Failed to refresh stored session:', refreshError);
                // Clear invalid stored session
                await SecureStore.deleteItemAsync(SESSION_KEY);
              }
            }
          }
        } catch (error) {
          console.error('[Auth Store] Error restoring session from SecureStore:', error);
          // Clear corrupted stored session
          try {
            await SecureStore.deleteItemAsync(SESSION_KEY);
          } catch (clearError) {
            console.error('[Auth Store] Error clearing corrupted session:', clearError);
          }
        }
      }

      if (sessionError) {
        console.error('Error getting session:', sessionError);
        set({ isLoading: false, isInitialized: true });
        return;
      }

      if (session) {
        // 3. Fetch user profile
        const { user, error: userError } = await authService.getCurrentUser();

        if (userError) {
          console.error('Error fetching user:', userError);
          set({ session: null, user: null, isAuthenticated: false, isLoading: false, isInitialized: true });
          return;
        }

        // 4. Set user and session
        set({
          session,
          user,
          isAuthenticated: true,
          isLoading: false,
          isInitialized: true,
          hasCompletedOnboarding: user?.has_completed_onboarding ?? false,
        });

        // 4a. Sync subscription status from database
        if (user) {
          try {
            const { syncSubscriptionStatus } = await import('@services/subscriptionState');
            await syncSubscriptionStatus(user.id);
          } catch (error) {
            console.error('[Auth Store] Error syncing subscription status during init:', error);
            // Don't block initialization on subscription sync failure
          }

          // 4b. Set up realtime listeners for subscription changes
          try {
            const subscriptionChannel = supabase
              .channel(`user-subscriptions:${user.id}`)
              .on(
                'postgres_changes',
                {
                  event: '*',
                  schema: 'public',
                  table: 'subscriptions',
                  filter: `user_id=eq.${user.id}`,
                },
                async () => {
                  console.log('[Auth Store] Subscription change detected, syncing...');
                  const { syncSubscriptionStatus: sync } = await import('@services/subscriptionState');
                  await sync(user.id);
                  logTelemetry('subscription_realtime_sync', { user_id: user.id, source: 'realtime' });
                }
              )
              .subscribe();
            
            // Store channel reference for cleanup on sign out
            (get as any).__subscriptionChannel = subscriptionChannel;
          } catch (error) {
            console.error('[Auth Store] Error setting up realtime subscription listener:', error);
            logTelemetry('subscription_realtime_setup_error', { 
              user_id: user.id, 
              error: error instanceof Error ? error.message : String(error) 
            });
          }
        }

        // 5. Set Sentry user context for error tracking
        if (user && session) {
          setSentryUser(user.id, session.user.email ?? undefined, user.username);
        }

        // 6. Persist session (trimmed to fit SecureStore 2KB limit)
        await persistSessionSecurely(session);
      } else {
        // No session - check AsyncStorage for local onboarding completion
        const localOnboarding = await AsyncStorage.getItem('hasCompletedOnboarding');
        set({ 
          isLoading: false, 
          isInitialized: true,
          hasCompletedOnboarding: localOnboarding === 'true',
        });
      }

      // 7. Set up auth state listener
      supabase.auth.onAuthStateChange(async (event, session) => {

        if (event === 'SIGNED_IN' && session) {
          const { user, error } = await authService.getCurrentUser();
          if (!error && user) {
            // Check if user completed onboarding locally but not in database
            const localOnboarding = await AsyncStorage.getItem('hasCompletedOnboarding');
            const shouldSyncOnboarding = localOnboarding === 'true' && !user.has_completed_onboarding;
            
            if (shouldSyncOnboarding) {
              // Sync local onboarding completion to database
              try {
                const { data: updatedUser } = await userService.completeOnboarding(user.id, {
                  has_completed_onboarding: true,
                });
                if (updatedUser) {
                  set({ 
                    session, 
                    user: updatedUser, 
                    isAuthenticated: true, 
                    isLoading: false,
                    hasCompletedOnboarding: true,
                  });
                  // Clear local storage since it's now in database
                  await AsyncStorage.removeItem('hasCompletedOnboarding');
                  
                  // Sync subscription status after onboarding sync
                  try {
                    const { syncSubscriptionStatus } = await import('@services/subscriptionState');
                    await syncSubscriptionStatus(updatedUser.id);
                  } catch (error) {
                    console.error('[Auth Store] Error syncing subscription status after onboarding sync:', error);
                    // Don't block on subscription sync failure
                  }
                }
              } catch (syncError) {
                console.error('Error syncing onboarding to database:', syncError);
                // Continue with user data even if sync fails
                set({ 
                  session, 
                  user, 
                  isAuthenticated: true, 
                  isLoading: false,
                  hasCompletedOnboarding: user.has_completed_onboarding ?? false,
                });
              }
            } else {
              set({ 
                session, 
                user, 
                isAuthenticated: true, 
                isLoading: false,
                hasCompletedOnboarding: user.has_completed_onboarding ?? false,
              });
            }
            
            // Sync subscription status after sign-in
            if (user) {
              try {
                const { syncSubscriptionStatus } = await import('@services/subscriptionState');
                await syncSubscriptionStatus(user.id);
              } catch (error) {
                console.error('[Auth Store] Error syncing subscription status on sign-in:', error);
                // Don't block sign-in on subscription sync failure
              }
            }
            
            setSentryUser(user.id, session.user.email, user.username);
            
            // Persist session (trimmed to fit SecureStore 2KB limit)
            await persistSessionSecurely(session);
          }
        } else if (event === 'SIGNED_OUT') {
          set({ session: null, user: null, isAuthenticated: false, isLoading: false });
          clearSentryUser();
          await clearSessionStorage();
          await SecureStore.deleteItemAsync(SESSION_KEY);
        } else if (event === 'TOKEN_REFRESHED' && session) {
          set({ session });
          await persistSessionSecurely(session);
        } else if (event === 'USER_UPDATED' && session) {
          const { user, error } = await authService.getCurrentUser();
          if (!error && user) {
            set({ 
              session, 
              user,
              hasCompletedOnboarding: user.has_completed_onboarding ?? false,
            });
            setSentryUser(user.id, session.user.email, user.username);
            
            // Sync subscription status when user is updated
            try {
              const { syncSubscriptionStatus } = await import('@services/subscriptionState');
              await syncSubscriptionStatus(user.id);
            } catch (error) {
              console.error('[Auth Store] Error syncing subscription status on user update:', error);
              // Don't block user update on subscription sync failure
            }
          }
        }
      });
    } catch (error) {
      console.error('Initialize error:', error);
      set({ isLoading: false, isInitialized: true });
    }
  },

  // Sign up new user
  signUp: async (email, password, username, displayName) => {
    try {
      set({ isLoading: true });

      const { error } = await authService.signUp({
        email,
        password,
        username,
        displayName,
      });

      if (error) {
        set({ isLoading: false });
        return { error };
      }

      // User and session will be set by the onAuthStateChange listener
      return { error: null };
    } catch (error) {
      console.error('Sign up error:', error);
      set({ isLoading: false });
      return { error: error as Error };
    }
  },

  // Sign in existing user
  signIn: async (email, password) => {
    try {
      set({ isLoading: true });

      const { error } = await authService.signIn({
        email,
        password,
      });

      if (error) {
        set({ isLoading: false });
        return { error };
      }

      // User and session will be set by the onAuthStateChange listener
      return { error: null };
    } catch (error) {
      console.error('Sign in error:', error);
      set({ isLoading: false });
      return { error: error as Error };
    }
  },

  // Sign in with Google OAuth
  signInWithGoogle: async () => {
    try {
      set({ isLoading: true });

      const { error } = await authService.signInWithGoogle();

      if (error) {
        set({ isLoading: false });
        logTelemetry('auth_oauth_error', {
          provider: 'google',
          message: error.message,
        });
        return { error };
      }

      logTelemetry('auth_oauth_success', {
        provider: 'google',
      });

      // User and session will be set by the onAuthStateChange listener
      return { error: null };
    } catch (error) {
      console.error('Sign in with Google error:', error);
      set({ isLoading: false });
      logTelemetry('auth_oauth_error', {
        provider: 'google',
        message: error instanceof Error ? error.message : String(error),
      });
      return { error: error as Error };
    }
  },

  // Sign in with Apple OAuth
  signInWithApple: async () => {
    try {
      set({ isLoading: true });

      const { error } = await authService.signInWithApple();

      if (error) {
        set({ isLoading: false });
        logTelemetry('auth_oauth_error', {
          provider: 'apple',
          message: error.message,
        });
        return { error };
      }

      logTelemetry('auth_oauth_success', {
        provider: 'apple',
      });

      // User and session will be set by the onAuthStateChange listener
      return { error: null };
    } catch (error) {
      console.error('Sign in with Apple error:', error);
      set({ isLoading: false });
      logTelemetry('auth_oauth_error', {
        provider: 'apple',
        message: error instanceof Error ? error.message : String(error),
      });
      return { error: error as Error };
    }
  },

  // Sign out user
  signOut: async () => {
    try {
      set({ isLoading: true });

      const { error } = await authService.signOut();

      if (error) {
        console.error('Sign out error:', error);
      }

      // Unsubscribe from realtime channels
      try {
        const channel = (get as any).__subscriptionChannel;
        if (channel) {
          await supabase.removeChannel(channel);
          (get as any).__subscriptionChannel = null;
        }
      } catch (error) {
        console.error('[Auth Store] Error unsubscribing from realtime:', error);
      }

      // Clear state (will also be handled by onAuthStateChange listener)
      set({
        user: null,
        session: null,
        isAuthenticated: false,
        isLoading: false,
      });

      // Clear persisted session
      await clearSessionStorage();
      await SecureStore.deleteItemAsync(SESSION_KEY);
    } catch (error) {
      console.error('Sign out error:', error);
      set({ isLoading: false });
    }
  },

  // Update user profile
  updateUser: async (updates) => {
    try {
      const { user } = get();
      if (!user) {
        return { error: new Error('No user logged in') };
      }


      const { user: updatedUser, error } = await authService.updateProfile(user.id, updates);


      if (error) {
        console.error('Auth service error:', error);
        return { error };
      }

      if (updatedUser) {
        set({ user: updatedUser });
      }

      return { error: null };
    } catch (error) {
      console.error('Update user error:', error);
      return { error: error as Error };
    }
  },

  // Alias for updateUser (for clarity)
  updateProfile: async (updates: Partial<User>) => get().updateUser(updates),

  // Complete onboarding
  completeOnboarding: async () => {
    try {
      const { user } = get();
      if (!user) {
        return { error: new Error('No user logged in') };
      }

      const { data: updatedUser, error } = await userService.completeOnboarding(user.id, {
        has_completed_onboarding: true,
      });

      if (error) {
        console.error('Complete onboarding error:', error);
        return { error };
      }

      if (updatedUser) {
        set({ 
          user: updatedUser, 
          hasCompletedOnboarding: true 
        });
        logTelemetry('onboarding_completed', { user_id: user.id });
      }

      return { error: null };
    } catch (error) {
      console.error('Complete onboarding error:', error);
      return { error: error as Error };
    }
  },

  // Direct setters (for external use if needed)
  setUser: (user) => set({
    user,
    isAuthenticated: !!user,
    hasCompletedOnboarding: user?.has_completed_onboarding ?? false,
  }),
  setSession: (session) => set({ session }),
  setLoading: (isLoading) => set({ isLoading }),
  setHasCompletedOnboarding: (completed) => set({ hasCompletedOnboarding: completed }),
  setProStatus: (isPro, expiry, isTrial = false) => set({
    isPro,
    isTrial,
    subscriptionExpiry: expiry ?? null,
  }),

  // Update subscription status (syncs with client state and logs telemetry)
  updateSubscriptionStatus: async (isPro, expiry, isTrial = false) => {
    const userId = get().user?.id;
    if (!userId) return;

    try {
      const wasPro = get().isPro;
      set({ 
        isPro, 
        isTrial,
        subscriptionExpiry: expiry ?? null, 
        lastSubscriptionSyncAt: Date.now() 
      });

      // Unlock premium quota if user just became Pro (including trial users)
      if (isPro && !wasPro) {
        const { unlockPremiumQuota } = await import('@services/userQuota');
        await unlockPremiumQuota(userId);
      }

      logTelemetry('subscription_status_updated', {
        isPro,
        isTrial,
        expiry: expiry?.toISOString(),
        user_id: userId,
        was_pro: wasPro,
      });
    } catch (error) {
      console.error('[AuthStore] Error updating subscription status:', error);
      logTelemetry('subscription_status_update_error', {
        isPro,
        isTrial,
        expiry: expiry?.toISOString(),
        error: error instanceof Error ? error.message : String(error),
        user_id: userId,
      });
    }
  },
}));
