import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { useAuthStore } from '@stores';

export default function SettingsLayout() {
  const router = useRouter();
  const segments = useSegments();
  const { isAuthenticated } = useAuthStore();

  // Protect settings screens except legal ones
  useEffect(() => {
    const currentScreen = segments[segments.length - 1];
    const protectedScreens = ['index', 'account', 'preferences', 'support', 'notifications', 'security'];

    if (protectedScreens.includes(currentScreen) && !isAuthenticated) {
      router.replace('/auth');
    }
  }, [segments, isAuthenticated, router]);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="account" />
      <Stack.Screen name="preferences" />
      <Stack.Screen name="support" />
      <Stack.Screen name="terms" />
      <Stack.Screen name="privacy" />
    </Stack>
  );
}
