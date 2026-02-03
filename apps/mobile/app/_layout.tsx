import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Sentry from '@sentry/react-native';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';

import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { initSentry } from '@/services/sentry';
import { initAnalytics } from '@/services/analytics';
import { getPublicEnv } from '@/config/env';
import { ErrorBoundary } from '@/ui/components/ErrorBoundary';

initSentry();
initAnalytics();

function RouteGuard() {
  const { isReady, user } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (!isReady) return;

    const env = getPublicEnv();
    if (!env.ok) {
      router.replace('/missing-config');
      return;
    }

    const inAuthGroup = segments[0] === '(auth)';
    const isConfigScreen = segments[0] === 'missing-config';

    if (!user && !inAuthGroup && !isConfigScreen) {
      router.replace('/(auth)/sign-in');
      return;
    }

    if (user && inAuthGroup) {
      router.replace('/(tabs)/feed');
    }
  }, [isReady, user, segments, router]);

  return null;
}

function RootLayout() {
  const scheme = useColorScheme();

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <ErrorBoundary>
          <RouteGuard />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="missing-config" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="recipe/[id]" />
            <Stack.Screen name="paywall" />
          </Stack>
        </ErrorBoundary>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

export default Sentry.wrap(RootLayout);
