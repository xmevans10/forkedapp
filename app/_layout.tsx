import '../global.css';
import { Stack, useRouter, useSegments } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts, DMSans_400Regular, DMSans_500Medium, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { View, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemeProvider } from '@contexts';
import { useAuthStore } from '@stores';
import { migrateLocalDraftsToDb, useRecipeStore } from '@stores/recipeStore';
import { useEffect } from 'react';
import { initSentry } from '@services/sentry';
import NetInfo from '@react-native-community/netinfo';
import { ErrorBoundary } from '@components/base';

// Initialize Sentry error monitoring on app start
initSentry();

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
          console.log('[Migration] Skipped - already ran for user:', user.id);
          const { logTelemetry } = await import('@utils/telemetry');
          logTelemetry('migration_skipped', { user_id: user.id, reason: 'already_migrated' });
          return;
        }

        if (cancelled) return;

        // Run migration (idempotent by design)
        const result = await migrateLocalDraftsToDb();
        if (result.total > 0) {
          console.log('[Migration] Synced drafts to cloud:', result);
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
        console.log('[Sync] Network online, processing queue...');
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
    
    // Allowed routes for authenticated users outside of tabs
    const protectedRoutes = ['settings', 'generating', 'recipe', 'recipe-preview', 'edit-profile', 'user', 'followers-following', 'searchresults'];
    const inProtectedRoute = segments.some(segment => protectedRoutes.includes(segment));

    if (!isAuthenticated && inAuthGroup) {
      // User is not authenticated but trying to access protected routes
      router.replace('/auth');
    } else if (isAuthenticated && !hasCompletedOnboarding && !inOnboarding) {
      // User is authenticated but hasn't completed onboarding
      router.replace('/onboarding');
    } else if (isAuthenticated && hasCompletedOnboarding && inOnboarding) {
      // User has completed onboarding but is on onboarding screen, redirect to tabs
      router.replace('/(tabs)');
    } else if (isAuthenticated && !inAuthGroup && !inAuthScreens && !inProtectedRoute && !inOnboarding && segments.length > 0) {
      // User is authenticated but not in any defined route, redirect to home
      router.replace('/(tabs)');
    }
  }, [isAuthenticated, hasCompletedOnboarding, segments, isInitialized]);

  if (!fontsLoaded || !isInitialized) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <ThemeProvider>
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
          </SafeAreaProvider>
        </ThemeProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}
