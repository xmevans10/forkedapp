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

      // Unlock premium quota if user just became Pro (including trial users)
      if (isPro && !wasPro) {
        try {
          const { unlockPremiumQuota } = await import('@services/userQuota');
          await unlockPremiumQuota(userId);
        } catch (quotaError) {
          // Log error but don't fail the subscription update
          console.error('[AuthStore] Error unlocking premium quota:', quotaError);
          logTelemetry('premium_quota_unlock_error', {
            user_id: userId,
            error: quotaError instanceof Error ? quotaError.message : String(quotaError),
          });
        }
      }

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
