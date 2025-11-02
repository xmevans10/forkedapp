import '../global.css';
import { Stack, useRouter, useSegments } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts, DMSans_400Regular, DMSans_500Medium, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { View, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemeProvider, PaywallProvider } from '@contexts';
import { useAuthStore, useRecipeStore } from '@stores';
import { migrateLocalDraftsToDb } from '@stores/recipeStore';
import { useEffect } from 'react';
import { initSentry } from '@services/sentry';
import NetInfo from '@react-native-community/netinfo';
import { ErrorBoundary } from '@components/base';
import { initializePushNotifications } from '@services/pushNotifications';
import { PaywallModal } from '@components/paywall/PaywallModal';
// StripeProvider will be conditionally imported when package is available
let StripeProvider: any = ({ children }: { children: React.ReactNode }) => children;
import * as Linking from 'expo-linking';
import { syncSubscriptionStatus } from '@services/subscriptionState';
import { getPaywallManager } from '@contexts/PaywallProvider';
import { logTelemetry } from '@utils/telemetry';
import Constants from 'expo-constants';

// Initialize Sentry error monitoring on app start
initSentry();

// Initialize push notifications
initializePushNotifications().catch(error => {
  console.error('Failed to initialize push notifications:', error);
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

  // Initialize auth store on app startup
  useEffect(() => {
    initialize();
  }, []);

  // Handle deep links for paywall success
  useEffect(() => {
    const handleDeepLink = async ({ url }: { url: string }) => {
      console.log('[DeepLink] Received URL:', url);

      if (url.includes('paywall-success')) {
        try {
          logTelemetry('checkout_return_success');

          // Sync subscription status
          const { user } = useAuthStore.getState();
          if (user?.id) {
            await syncSubscriptionStatus(user.id);

            // Check if user is now Pro
            const { isPro } = useAuthStore.getState();
            if (isPro) {
              logTelemetry('paywall_purchase_success');
              getPaywallManager().resumePendingAction();
            } else {
              console.warn('[DeepLink] User returned from checkout but is not Pro');
              logTelemetry('checkout_return_success_but_not_pro');
            }
          } else {
            console.error('[DeepLink] No authenticated user found');
            logTelemetry('checkout_return_error', { reason: 'no_user' });
          }
        } catch (error) {
          console.error('[DeepLink] Error handling paywall success:', error);
          logTelemetry('checkout_return_error', {
            reason: error instanceof Error ? error.message : String(error)
          });
        }
      }
    };

    const subscription = Linking.addEventListener('url', handleDeepLink);

    // Handle initial URL if app was opened from deep link
    Linking.getInitialURL().then((url) => {
      if (url) {
        handleDeepLink({ url });
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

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
        console.error('[Migration] Error during one-shot migration:', error);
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

  // Handle navigation based on auth state
  useEffect(() => {
    if (!isInitialized) return;

    // Check if user is in protected routes (tabs)
    const inAuthGroup = segments.includes('(tabs)');
    const inAuthScreens = segments.includes('auth');
    const inOnboarding = segments.includes('onboarding');
    const inIndex = segments.includes('index');

    // Allowed routes for authenticated users outside of tabs
    const protectedRoutes = ['generating', 'recipe', 'recipe-preview', 'edit-profile', 'user', 'followers-following', 'searchresults', 'settings'];
    const inProtectedRoute = segments.some(segment => protectedRoutes.includes(segment));

    // Allow access to legal screens (terms/privacy) even when not authenticated
    const inLegalScreen = segments.includes('settings') && (segments.includes('terms') || segments.includes('privacy'));

    // TEMP: Force onboarding on app launch for testing, but not after completion
    if (!inOnboarding && (inIndex || inAuthScreens) && !hasCompletedOnboarding) {
      router.replace('/onboarding');
      return;
    }

    if (!isAuthenticated && inAuthGroup) {
      // User is not authenticated but trying to access protected routes
      router.replace('/auth');
    } else if (isAuthenticated && !hasCompletedOnboarding && !inOnboarding) {
      // User is authenticated but hasn't completed onboarding
      router.replace('/onboarding');
    } else if (hasCompletedOnboarding && inOnboarding) {
      // User has completed onboarding but is on onboarding screen
      if (isAuthenticated) {
        // User is logged in - redirect to tabs
        router.replace('/(tabs)');
      } else {
        // User is not logged in - redirect to auth
        router.replace('/auth');
      }
    } else if (isAuthenticated && !inAuthGroup && !inAuthScreens && !inProtectedRoute && !inLegalScreen && !inOnboarding && segments.length > 0) {
      // User is authenticated but not in any defined route, redirect to home
      router.replace('/(tabs)');
    } else if (!isAuthenticated && hasCompletedOnboarding && !inAuthScreens && !inLegalScreen && !inOnboarding && segments.length > 0) {
      // User has completed onboarding but not logged in - redirect to auth
      router.replace('/auth');
    }
  }, [isAuthenticated, hasCompletedOnboarding, segments, isInitialized]);

  if (!fontsLoaded || !isInitialized) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const renderRoot = () => (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StripeProvider
        publishableKey={Constants.expoConfig?.extra?.stripe?.publishableKey || ''}
        urlScheme="forked"
      >
        <ThemeProvider>
          <PaywallProvider>
            <SafeAreaProvider>
              <Stack
                screenOptions={{
                  headerShown: false,
                }}
              >
                <Stack.Screen name="auth" options={{ headerShown: false }} />
                <Stack.Screen name="onboarding" options={{ headerShown: false }} />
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
              {/* Mount PaywallModal near root */}
              <PaywallModal />
            </SafeAreaProvider>
          </PaywallProvider>
        </ThemeProvider>
      </StripeProvider>
    </GestureHandlerRootView>
  );

  return (
    <ErrorBoundary>
      {renderRoot()}
    </ErrorBoundary>
  );
}
