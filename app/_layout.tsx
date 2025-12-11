import '../global.css';
import { Stack, useRouter, useSegments, useGlobalSearchParams } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts, DMSans_400Regular, DMSans_500Medium, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { View, ActivityIndicator, AppState } from 'react-native';
import { ThemeProvider, SuperwallIdentityBridge } from '@contexts';
import { useAuthStore, useRecipeStore, usePatchNotesStore } from '@stores';
import { migrateLocalDraftsToDb } from '@stores/recipeStore';
import { useEffect, useRef } from 'react';
import { initSentry } from '@services/sentry';
import NetInfo from '@react-native-community/netinfo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ErrorBoundary } from '@components/base';
import { initializePushNotifications } from '@services/pushNotifications';
import { logTelemetry } from '@utils/telemetry';
import Constants from 'expo-constants';
import { SuperwallProvider } from 'expo-superwall';
import { shouldRequireBiometric, authenticateWithBiometric } from '@services/biometric';
import { PatchNotesOverlay } from '@components';

import { log, logSafeUserId } from '@lib/logger';

// Initialize Sentry error monitoring on app start
initSentry();

// Initialize push notifications
initializePushNotifications().catch(error => {
  log.error('push_init_failed', { error });
});

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_700Bold,
  });

  const { initialize, isInitialized, isAuthenticated, user, hasCompletedOnboarding } = useAuthStore();
  const segments = useSegments();
  const router = useRouter();
  const globalSearchParams = useGlobalSearchParams();
  const loadPatchNotes = usePatchNotesStore((state) => state.loadLatest);

  // Track previous navigation state to avoid redundant logging
  const prevNavStateRef = useRef<{
    segments: string[];
    isAuthenticated: boolean;
    hasCompletedOnboarding: boolean;
    forceOnboarding: boolean;
  } | null>(null);

  // Check if force query parameter is present
  const forceOnboarding = globalSearchParams.force === 'true';

  // Initialize auth store on app startup
  useEffect(() => {
    initialize();
  }, []);

  // Fetch patch notes once the app is initialized
  useEffect(() => {
    if (!isInitialized) return;
    loadPatchNotes();
  }, [isInitialized, loadPatchNotes]);

  // Run migration when user is authenticated (one-shot per user per device)
  useEffect(() => {
    let cancelled = false;

    async function runMigrationOnce() {
      if (!isAuthenticated || !user?.id) return;

      // One-shot guard: check if migration already ran for this user
      const migrationKey = `migrated:${user.id}`;
      try {
        const alreadyMigrated = await AsyncStorage.getItem(migrationKey);
        if (alreadyMigrated) {
          const { logTelemetry } = await import('@utils/telemetry');
          logTelemetry('migration_skipped', { user_id: user.id, reason: 'already_migrated' });
          return;
        }

        if (cancelled) return;

        // Run migration (idempotent by design)
        const result = await migrateLocalDraftsToDb();
        if (result.total > 0) {
        }

        // Mark as migrated for this user
        await AsyncStorage.setItem(migrationKey, '1');

        // Process any pending sync queue items
        useRecipeStore.getState().processSyncQueue();
      } catch (error) {
        log.error('[Migration] Error during one-shot migration', {
          error,
          userId: user?.id ? logSafeUserId(user.id) : undefined,
        });
        const { logTelemetry } = await import('@utils/telemetry');
        logTelemetry('migration_error', {
          user_id: user.id,
          error: error instanceof Error ? error.message : String(error)
        });
      }
    }

    runMigrationOnce();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]); // Only depend on auth state, not user.id changes

  // Network listener for offline/online sync
  useEffect(() => {
    if (!isAuthenticated) return;

    const unsubscribe = NetInfo.addEventListener(state => {
      if (state.isConnected && state.isInternetReachable) {
        useRecipeStore.getState().processSyncQueue();
      }
    });

    return () => {
      unsubscribe();
    };
  }, [isAuthenticated]);

  // AppState listener for subscription sync on foreground
  useEffect(() => {
    if (!isAuthenticated || !user?.id) return;

    const subscription = AppState.addEventListener('change', async (state) => {
      if (state === 'active') {
        // App came to foreground - sync subscription if last sync is older than 15 minutes
        const { lastSubscriptionSyncAt } = useAuthStore.getState();
        const now = Date.now();
        const fifteenMinutes = 15 * 60 * 1000;

        if (!lastSubscriptionSyncAt || (now - lastSubscriptionSyncAt) > fifteenMinutes) {
          try {
            const { syncSubscriptionStatus } = await import('@services/subscriptionState');
            await syncSubscriptionStatus(user.id);
            logTelemetry('subscription_foreground_sync', {
              user_id: user.id,
              time_since_last_sync_ms: lastSubscriptionSyncAt ? now - lastSubscriptionSyncAt : null
            });
          } catch (error) {
            log.error('[AppLayout] Error syncing subscription on foreground', {
              error,
              userId: logSafeUserId(user.id),
            });
          }
        }

        // Check if biometric authentication is required
        try {
          const requiresBiometric = await shouldRequireBiometric(5 * 60 * 1000); // 5 minutes
          if (requiresBiometric) {
            const biometricName = await import('@services/biometric').then(m => m.getBiometricName());
            const result = await authenticateWithBiometric(`Use ${await biometricName} to unlock Forked`);

            if (!result.success) {
              // If biometric fails, sign out the user for security
              if (result.error && !result.error.includes('cancelled')) {
                log.warn('[AppLayout] Biometric authentication failed, signing out', {
                  error: result.error,
                  userId: logSafeUserId(user.id),
                });
                useAuthStore.getState().signOut();
                logTelemetry('biometric_auth_failed', {
                  user_id: user.id,
                  error: result.error
                });
              }
            } else {
              logTelemetry('biometric_auth_success', { user_id: user.id });
            }
          }
        } catch (error) {
          log.error('[AppLayout] Error checking biometric authentication', {
            error,
            userId: logSafeUserId(user.id),
          });
          // Don't block app usage if biometric check fails
        }

      }
    });

    return () => {
      subscription?.remove();
    };
  }, [isAuthenticated, user?.id]);

  // Always refresh patch notes on app foreground, even when logged out
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        loadPatchNotes();
      }
    });

    return () => subscription.remove();
  }, [loadPatchNotes]);

  // Force flag is now read from global search params (query parameter)
  useEffect(() => {
    log.debug('[Layout] Checking global search params for force parameter', {
      globalSearchParams,
      forceOnboarding,
    });
  }, [globalSearchParams, forceOnboarding]);

  // Handle navigation based on auth state
  useEffect(() => {
    if (!isInitialized) {
      log.debug('[Layout] Navigation check skipped - not initialized');
      return;
    }

    // Check if navigation state has actually changed
    const currentNavState = {
      segments,
      isAuthenticated,
      hasCompletedOnboarding,
      forceOnboarding,
    };

    const hasNavStateChanged = !prevNavStateRef.current ||
      prevNavStateRef.current.segments.join(',') !== segments.join(',') ||
      prevNavStateRef.current.isAuthenticated !== isAuthenticated ||
      prevNavStateRef.current.hasCompletedOnboarding !== hasCompletedOnboarding ||
      prevNavStateRef.current.forceOnboarding !== forceOnboarding;

    // Update ref with current state
    prevNavStateRef.current = currentNavState;

    // Only log if navigation state actually changed
    if (hasNavStateChanged) {
      // Check current route
      const inAuthGroup = segments.includes('(tabs)');
      const inAuthScreens = segments.includes('auth');
      const inOnboarding = segments.includes('onboarding');
      const inIndex = segments.includes('index');

      // Allowed routes for authenticated users outside of tabs
      const protectedRoutes = ['generating', 'recipe', 'recipe-preview', 'edit-profile', 'user', 'followers-following', 'searchresults', 'settings', 'cooking-history'];
      const inProtectedRoute = segments.some(segment => protectedRoutes.includes(segment));

      // Allow access to legal screens (terms/privacy) even when not authenticated
      const inLegalScreen = segments.includes('settings') && (segments.includes('terms') || segments.includes('privacy'));

      const shouldShowOnboarding = !hasCompletedOnboarding || forceOnboarding;

      log.debug('navigation_check', {
        segments: segments.join('/'),
        isAuthenticated,
        hasCompletedOnboarding,
        forceOnboarding,
        shouldShowOnboarding,
        inOnboarding,
        inAuthGroup,
        inAuthScreens,
        inIndex,
        inProtectedRoute,
        userId: user?.id ? logSafeUserId(user.id) : undefined,
        isLoading: useAuthStore.getState().isLoading,
      });

      // Log when isAuthenticated changes
      if (isAuthenticated) {
        log.debug('auth_state_true');
      } else {
        log.debug('auth_state_false');
      }

      // Navigation logic - simplified to prevent loops
      if (isAuthenticated) {
        log.debug('authenticated_navigation_check');
        // Authenticated user logic
        if (shouldShowOnboarding && !inOnboarding && !forceOnboarding) {
          log.debug('redirect_authenticated_to_onboarding');
          router.replace('/onboarding');
        } else if (!shouldShowOnboarding && inOnboarding && !forceOnboarding) {
          log.debug('redirect_authenticated_to_tabs_from_onboarding');
          router.replace('/(tabs)');
        } else if (inAuthScreens && !inProtectedRoute && !inLegalScreen) {
          // If authenticated and on auth screens (including callback), redirect to tabs
          log.debug('redirect_authenticated_away_from_auth', {
            segments: segments.join('/'),
            isAuthenticated,
          });
          router.replace('/(tabs)');
        } else if (!inAuthGroup && !inProtectedRoute && !inLegalScreen && !inOnboarding && segments.length > 0) {
          log.debug('redirect_authenticated_unknown_route');
          router.replace('/(tabs)');
        }
      } else {
        log.debug('unauthenticated_navigation_check');
        // Unauthenticated user logic
        if (shouldShowOnboarding && !inOnboarding) {
          log.debug('redirect_unauthenticated_to_onboarding');
          router.replace('/onboarding');
        } else if (!shouldShowOnboarding && !inAuthScreens && !inLegalScreen) {
          log.debug('redirect_unauthenticated_to_auth');
          router.replace('/auth');
        }
      }
    }
  }, [isAuthenticated, hasCompletedOnboarding, segments, isInitialized, forceOnboarding, globalSearchParams, user?.id]);

  if (!fontsLoaded || !isInitialized) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const renderRoot = () => {
    const superwallKey = Constants.expoConfig?.extra?.superwall?.publicApiKey;
    if (!superwallKey) {
      log.warn('[RootLayout] WARNING: EXPO_PUBLIC_SUPERWALL_API_KEY is not configured. Paywalls will not function.');
    }

    console.log(`[PAYWALL_DEBUG] Superwall API key configured: ${!!superwallKey}`);

    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SuperwallProvider
          apiKeys={{
            ios: superwallKey || '',
            android: superwallKey || '',
          }}
        >
          <ThemeProvider>
            <SafeAreaProvider>
              <SuperwallIdentityBridge />
              <PatchNotesOverlay />
              <Stack
                screenOptions={{
                  headerShown: false,
                }}
              >
                <Stack.Screen name="auth" options={{ headerShown: false }} />
                <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
                <Stack.Screen name="onboarding/index" options={{ headerShown: false }} />
                <Stack.Screen name="generating" options={{ headerShown: false }} />
                <Stack.Screen name="recipe-preview" options={{ headerShown: false }} />
                <Stack.Screen name="recipe/[id]" options={{ headerShown: false }} />
                <Stack.Screen name="settings" options={{ headerShown: false }} />
                <Stack.Screen name="searchresults" options={{ headerShown: false }} />
                <Stack.Screen name="edit-profile" options={{ headerShown: false }} />
                <Stack.Screen name="user/[username]" options={{ headerShown: false }} />
                <Stack.Screen name="followers-following/[userId]" options={{ headerShown: false }} />
                <Stack.Screen name="diagnostics" options={{ headerShown: false }} />
                <Stack.Screen name="reset-password" options={{ headerShown: false }} />
                <Stack.Screen name="index" options={{ headerShown: false }} />
              </Stack>
            </SafeAreaProvider>
          </ThemeProvider>
        </SuperwallProvider>
      </GestureHandlerRootView>
    );
  };

  return (
    <ErrorBoundary>
      {renderRoot()}
    </ErrorBoundary>
  );
}
