import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase, validateSchemaHealth } from '@services/supabase';
import * as authService from '@services/auth';
import * as userService from '@services/user';
import { setSentryUser, clearSentryUser } from '@services/sentry';
import { resetQuotaState, checkAndResetForUserChange, clearLastKnownUserId } from '@services/quotaState';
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

// P1 fix: SecureStore has a hard 2KB limit - enforce with strict threshold
// If the session exceeds this limit, SecureStore silently truncates data, corrupting the session
const SECURESTORE_SIZE_LIMIT_KB = 2.0;
const SECURESTORE_SAFE_THRESHOLD_KB = 1.9; // Leave small buffer for encoding overhead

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

  // P1 fix: If session exceeds safe threshold, store only essential tokens
  // This prevents silent corruption from SecureStore truncation
  if (sessionSizeKB > SECURESTORE_SAFE_THRESHOLD_KB) {
    console.warn(`[Auth Store] Session exceeds safe threshold (${sessionSizeKB.toFixed(2)} KB > ${SECURESTORE_SAFE_THRESHOLD_KB} KB), storing minimal session`);
    
    // Create minimal session with only essential tokens
    const minimalSession = {
      access_token: session.access_token,
      refresh_token: session.refresh_token,
      expires_at: session.expires_at,
      token_type: session.token_type || 'bearer',
    };
    const minimalStr = JSON.stringify(minimalSession);
    const minimalSizeKB = new TextEncoder().encode(minimalStr).length / 1024;
    
    if (minimalSizeKB > SECURESTORE_SIZE_LIMIT_KB) {
      // Even minimal session is too large - this should never happen in practice
      // but log and skip storage to prevent corruption
      console.error(`[Auth Store] Session too large even after trimming (${minimalSizeKB.toFixed(2)} KB) - skipping secure storage`);
      logTelemetry('securestore_session_too_large', { 
        original_size_kb: sessionSizeKB, 
        minimal_size_kb: minimalSizeKB,
      });
      // Don't store - rely on Supabase's in-memory session and token refresh
      return;
    }
    
    logTelemetry('securestore_minimal_session_stored', { 
      original_size_kb: sessionSizeKB, 
      minimal_size_kb: minimalSizeKB,
    });
    await SecureStore.setItemAsync(SESSION_KEY, minimalStr);
    return;
  }

  await SecureStore.setItemAsync(SESSION_KEY, sessionStr);
};

const getInitialState = () => ({
  user: null as User | null,
  session: null as Session | null,
  isLoading: true,
  isAuthenticated: false,
  isInitialized: false,
  schemaHealthError: null as string | null,
  hasCompletedOnboarding: false,
  isPro: false,
  isTrial: false,
  subscriptionExpiry: null as Date | null,
  lastSubscriptionSyncAt: null as number | null,
});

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
  signOut: () => Promise<{ error: Error | null }>;
  updateUser: (updates: Partial<User>) => Promise<{ error: Error | null }>;
  completeOnboarding: () => Promise<{ error: Error | null }>;
  setUser: (user: User | null) => void;
  setSession: (session: Session | null) => void;
  setLoading: (isLoading: boolean) => void;
  setHasCompletedOnboarding: (completed: boolean) => void;
  setProStatus: (isPro: boolean, expiry?: Date | null, isTrial?: boolean) => void;
  updateSubscriptionStatus: (isPro: boolean, expiry?: Date | null, isTrial?: boolean) => Promise<void>;
  reset: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  // Initial state
  ...getInitialState(),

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
      supabase.auth.onAuthStateChange(async (event: string, session: Session | null) => {
        console.log('🔔 [AuthStore] Auth state change event:', event, {
          hasSession: !!session,
          hasUser: !!session?.user,
          userId: session?.user?.id,
        });

        if (event === 'SIGNED_IN' && session) {
          console.log('✅ [AuthStore] SIGNED_IN event received');
          console.log('🔍 [AuthStore] Session details:', {
            hasSession: !!session,
            hasUser: !!session?.user,
            userId: session?.user?.id,
            email: session?.user?.email,
          });

          if (session.user) {
            // First attempt to fetch full user profile to get correct onboarding status
            // Use a short timeout (1.5 seconds) to avoid blocking the UI
            console.log('🔍 [AuthStore] Fetching user profile before setting authenticated state');
            const getUserPromise = authService.getCurrentUser();
            const timeoutPromise = new Promise<{ user: any; error: any }>((resolve) => {
              setTimeout(() => {
                console.warn('⚠️ [AuthStore] getCurrentUser timeout after 1.5s, falling back to session user');
                resolve({
                  user: null,
                  error: new Error('getCurrentUser timeout')
                });
              }, 1500); // 1.5 second timeout for onboarding status
            });

            const { user: fetchedUser, error: fetchError } = await Promise.race([getUserPromise, timeoutPromise]);

            let userToUse;
            if (fetchedUser && !fetchError) {
              console.log('✅ [AuthStore] Using fetched user profile for authenticated state');
              userToUse = fetchedUser;
            } else {
              console.log('⚡ [AuthStore] Falling back to session user for authenticated state');
              userToUse = buildUserFromSession(session.user);
              logTelemetry('auth_signin_fallback_to_session', {
                user_id: session.user.id,
                reason: fetchError?.message || 'timeout',
                timeout_ms: 1500
              });
            }

            // Check if user has changed and reset quota state if needed
            // This prevents cross-user contamination of auto-disabled state
            try {
              await checkAndResetForUserChange(userToUse.id);
            } catch (quotaResetError) {
              console.error('[AuthStore] Error checking quota state for user change:', quotaResetError);
              // Don't block sign-in on quota reset failure
            }

            // Set authenticated state with correct user data (including onboarding status)
            set({
              session,
              user: userToUse,
              isAuthenticated: true,
              isLoading: false,
              hasCompletedOnboarding: userToUse.has_completed_onboarding ?? false,
            });
            console.log('✅ [AuthStore] Authenticated state set with user:', userToUse.id);

            setSentryUser(userToUse.id, session.user.email, userToUse.username);

            // Identify user in PostHog for feature flag targeting
            // The DEV_TOOLS flag targets users with username='xmevans10', so we must identify with username property
            try {
              const { PostHog } = require('posthog-react-native');
              const posthog = PostHog.getInstance?.();
              if (posthog) {
                // Identify with user ID and set username as a person property for flag targeting
                posthog.identify(userToUse.id, {
                  email: session.user.email,
                  username: userToUse.username, // Critical: This property is used by DEV_TOOLS flag targeting
                  display_name: userToUse.display_name,
                });
                // Reload feature flags after identification to ensure targeting rules are applied
                posthog.reloadFeatureFlags();
                // #region agent log
                fetch('http://127.0.0.1:7242/ingest/948a9f04-83c4-43db-9c9c-43af6ca6fb87',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'authStore.ts:361',message:'PostHog identify called',data:{userId:userToUse.id,username:userToUse.username,flagsReloaded:true},timestamp:Date.now(),sessionId:'debug-session',runId:'run2',hypothesisId:'F'})}).catch(()=>{});
                // #endregion
              }
            } catch (posthogError) {
              // Fail silently if PostHog is not available
              // #region agent log
              fetch('http://127.0.0.1:7242/ingest/948a9f04-83c4-43db-9c9c-43af6ca6fb87',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'authStore.ts:371',message:'PostHog identify failed',data:{error:String(posthogError)},timestamp:Date.now(),sessionId:'debug-session',runId:'run2',hypothesisId:'F'})}).catch(()=>{});
              // #endregion
            }

            // Persist session (trimmed to fit SecureStore 2KB limit) - don't await
            persistSessionSecurely(session).catch((err) => {
              console.error('[AuthStore] Error persisting session:', err);
            });

            // If we used fallback user, continue background sync to update with full profile
            if (!fetchedUser || fetchError) {
              console.log('🔄 [AuthStore] Starting background profile sync after fallback');
              const backgroundPromise = authService.getCurrentUser();
              const backgroundTimeout = new Promise<{ user: any; error: any }>((resolve) => {
                setTimeout(() => {
                  console.warn('⚠️ [AuthStore] Background getCurrentUser timeout after 2s');
                  resolve({
                    user: userToUse,
                    error: new Error('Background getCurrentUser timeout')
                  });
                }, 2000);
              });

              // Fetch user profile in background (non-blocking)
              Promise.race([backgroundPromise, backgroundTimeout]).then(({ user, error }) => {
                if (!error && user) {
                  console.log('✅ [AuthStore] Background user fetch completed, updating state');

                  // Check if user completed onboarding locally but not in database
                  AsyncStorage.getItem('hasCompletedOnboarding').then((localOnboarding) => {
                    const shouldSyncOnboarding = localOnboarding === 'true' && !user.has_completed_onboarding;

                    if (shouldSyncOnboarding) {
                      // Sync local onboarding completion to database
                      userService.completeOnboarding(user.id, {
                        has_completed_onboarding: true,
                      }).then(({ data: updatedUser }) => {
                        if (updatedUser) {
                          set({
                            session,
                            user: updatedUser,
                            isAuthenticated: true,
                            isLoading: false,
                            hasCompletedOnboarding: true,
                          });
                          // Clear local storage since it's now in database
                          AsyncStorage.removeItem('hasCompletedOnboarding');

                          // Sync subscription status after onboarding sync
                          try {
                            const { syncSubscriptionStatus } = require('@services/subscriptionState');
                            syncSubscriptionStatus(updatedUser.id).catch((err: any) => {
                              console.error('[Auth Store] Error syncing subscription status:', err);
                            });
                          } catch (error) {
                            // Ignore import errors
                          }
                        } else {
                          // Update with fetched user even if onboarding sync fails
                          set({
                            session,
                            user,
                            isAuthenticated: true,
                            isLoading: false,
                            hasCompletedOnboarding: user.has_completed_onboarding ?? false,
                          });
                        }
                      }).catch((syncError) => {
                        console.error('Error syncing onboarding to database:', syncError);
                        // Update with fetched user even if sync fails
                        set({
                          session,
                          user,
                          isAuthenticated: true,
                          isLoading: false,
                          hasCompletedOnboarding: user.has_completed_onboarding ?? false,
                        });
                      });
                    } else {
                      // Update with full user profile
                      set({
                        session,
                        user,
                        isAuthenticated: true,
                        isLoading: false,
                        hasCompletedOnboarding: user.has_completed_onboarding ?? false,
                      });

                      // Sync subscription status in background
                      try {
                        const { syncSubscriptionStatus } = require('@services/subscriptionState');
                        syncSubscriptionStatus(user.id).catch((err: any) => {
                          console.error('[Auth Store] Error syncing subscription status:', err);
                        });
                      } catch (error) {
                        // Ignore import errors
                      }
                    }
                  }).catch((err) => {
                    console.error('[AuthStore] Error checking local onboarding:', err);
                    // Update with fetched user anyway
                    set({
                      session,
                      user,
                      isAuthenticated: true,
                      isLoading: false,
                      hasCompletedOnboarding: user.has_completed_onboarding ?? false,
                    });
                  });
                } else {
                  console.log('⚠️ [AuthStore] Background user fetch failed, keeping session user');
                }
              }).catch((err) => {
                console.error('[AuthStore] Background user fetch error:', err);
              });
            }

            return; // Exit early - state is already set
          }
        } else if (event === 'SIGNED_OUT') {
          console.log('🔔 [AuthStore] SIGNED_OUT event received');
          set({ session: null, user: null, isAuthenticated: false, isLoading: false });
          clearSentryUser();
          await clearSessionStorage();
          await SecureStore.deleteItemAsync(SESSION_KEY);
        } else if (event === 'TOKEN_REFRESHED' && session) {
          console.log('🔔 [AuthStore] TOKEN_REFRESHED event received');
          set({ session });
          await persistSessionSecurely(session);
        } else if (event === 'USER_UPDATED' && session) {
          console.log('🔔 [AuthStore] USER_UPDATED event received');
          const { user, error } = await authService.getCurrentUser();
          if (!error && user) {
            set({ 
              session, 
              user,
              hasCompletedOnboarding: user.has_completed_onboarding ?? false,
            });
            setSentryUser(user.id, session.user.email, user.username);
            
            // Identify user in PostHog for feature flag targeting
            try {
              const { PostHog } = require('posthog-react-native');
              const posthog = PostHog.getInstance?.();
              if (posthog) {
                posthog.identify(user.id, {
                  email: session.user.email,
                  username: user.username, // Critical: This property is used by DEV_TOOLS flag targeting
                  display_name: user.display_name,
                });
                // Reload feature flags after identification to ensure targeting rules are applied
                posthog.reloadFeatureFlags();
              }
            } catch (posthogError) {
              // Fail silently if PostHog is not available
            }
            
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

      set({ isLoading: false });

      if (error) {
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
      // Navigation will happen via _layout.tsx when isAuthenticated becomes true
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

      // ALWAYS reset isLoading, even on success
      // This prevents buttons from becoming permanently disabled
      set({ isLoading: false });

      if (error) {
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
      // Ensure isLoading is reset even on exception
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
    // Reset PostHog user on sign out
    try {
      const { PostHog } = require('posthog-react-native');
      const posthog = PostHog.getInstance?.();
      if (posthog) {
        posthog.reset();
      }
    } catch (posthogError) {
      // Fail silently if PostHog is not available
    }
    try {
      set({ isLoading: true });

      const { error } = await authService.signOut();

      if (error) {
        console.error('Sign out error:', error);
        return { error };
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

      // Reset quota state to prevent cross-user contamination
      // This ensures a new user doesn't inherit previous user's auto-disabled state
      try {
        await resetQuotaState();
        clearLastKnownUserId();
        console.log('[Auth Store] Quota state reset on sign out');
      } catch (quotaError) {
        console.error('[Auth Store] Error resetting quota state:', quotaError);
        // Don't block sign out on quota reset failure
      }

      return { error: null };
    } catch (error) {
      console.error('Sign out error:', error);
      set({ isLoading: false });
      return { error: error as Error };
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
      
      if (user) {
        // Authenticated user: update database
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
      } else {
        // Unauthenticated user: save to AsyncStorage and update store state
        try {
          await AsyncStorage.setItem('hasCompletedOnboarding', 'true');
          set({ hasCompletedOnboarding: true });
          logTelemetry('onboarding_completed', { user_id: null, unauthenticated: true });
          return { error: null };
        } catch (storageError) {
          console.error('Error saving onboarding completion to AsyncStorage:', storageError);
          // Still update store state even if AsyncStorage fails
          set({ hasCompletedOnboarding: true });
          logTelemetry('onboarding_completed', { 
            user_id: null, 
            unauthenticated: true,
            storage_error: storageError instanceof Error ? storageError.message : String(storageError)
          });
          // Return success even if storage fails - navigation should still work
          return { error: null };
        }
      }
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
      const currentState = get();
      const wasPro = currentState.isPro;
      const wasTrial = currentState.isTrial;
      const wasExpiry = currentState.subscriptionExpiry;

      // Check if any values actually changed
      const hasChanges =
        wasPro !== isPro ||
        wasTrial !== isTrial ||
        wasExpiry?.getTime() !== expiry?.getTime();

      set({
        isPro,
        isTrial,
        subscriptionExpiry: expiry ?? null,
        lastSubscriptionSyncAt: Date.now()
      });

      // Only log if there were actual changes
      if (hasChanges) {
        logTelemetry('subscription_status_updated', {
          isPro,
          isTrial,
          expiry: expiry?.toISOString(),
          user_id: userId,
          was_pro: wasPro,
        });
      }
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

  reset: () => {
    set({ ...getInitialState() });
    (get as any).__subscriptionChannel = null;
  },
}));

function buildUserFromSession(sessionUser: Session['user']): User {
  const metadata = sessionUser.user_metadata || {};
  const nowIso = new Date().toISOString();

  return {
    id: sessionUser.id,
    username:
      metadata.username ||
      sessionUser.email?.split('@')[0] ||
      sessionUser.id,
    display_name:
      metadata.full_name ||
      metadata.display_name ||
      sessionUser.email ||
      sessionUser.id,
    avatar_url: metadata.avatar_url ?? null,
    cover_url: metadata.cover_url ?? null,
    bio: metadata.bio ?? null,
    has_completed_onboarding: metadata.has_completed_onboarding ?? false,
    dietary_preferences: metadata.dietary_preferences ?? [],
    interests: metadata.interests ?? [],
    allergens: metadata.allergens ?? [],
    skill_level: metadata.skill_level ?? 'intermediate',
    price_sensitivity: metadata.price_sensitivity ?? 'moderate',
    home_locale: metadata.home_locale ?? null,
    preferred_time_of_day: metadata.preferred_time_of_day ?? [],
    portion_size_preference: metadata.portion_size_preference ?? null,
    last_username_change_at: metadata.last_username_change_at ?? null,
    created_at: metadata.created_at ?? nowIso,
    updated_at: metadata.updated_at ?? nowIso,
  };
}
