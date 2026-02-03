/**
 * OAuth Callback Handler
 * 
 * Handles OAuth callbacks from Google/Apple sign-in flows
 * Processes deep link URL and waits for auth state to update
 */

import { useEffect, useRef } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useRouter, usePathname, useLocalSearchParams } from 'expo-router';
import { useURL } from 'expo-linking';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores';
import { handleOAuthCallback } from '@services/auth';

export default function AuthCallbackScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { isAuthenticated, isInitialized } = useAuthStore();
  const url = useURL();
  const pathname = usePathname();
  const params = useLocalSearchParams();
  const processedRef = useRef(false);
  
  // Debug: Log component mount and all URL-related info
  useEffect(() => {
    console.log('[Callback] 🎯 Component mounted');
    console.log('[Callback] 📍 Pathname:', pathname);
    console.log('[Callback] 🔗 URL from useURL():', url);
    console.log('[Callback] 📦 Params from useLocalSearchParams():', Object.keys(params));
    console.log('[Callback] 🔐 isAuthenticated:', isAuthenticated);
    console.log('[Callback] ⚙️ isInitialized:', isInitialized);
  }, []);
  
  // Process deep link URL immediately on mount and when URL changes
  useEffect(() => {
    console.log('[Callback] 🔄 URL effect triggered, url:', url ? url.substring(0, 100) : 'null');
    console.log('[Callback] 🔄 processedRef.current:', processedRef.current);
    
    if (url && url.includes('auth/callback') && !processedRef.current) {
      processedRef.current = true;
      console.log('[Callback] ✅ Processing deep link URL:', url.substring(0, 100));
      handleOAuthCallback(url).catch((error) => {
        console.error('[Callback] ❌ Error processing callback:', error);
        // On error, redirect to auth screen after a short delay
        setTimeout(() => {
          console.log('[Callback] 🔙 Redirecting to /auth due to error');
          router.replace('/auth');
        }, 1000);
      });
    } else if (!url) {
      console.warn('[Callback] ⚠️ No URL from useURL() hook');
    } else if (!url.includes('auth/callback')) {
      console.warn('[Callback] ⚠️ URL does not contain "auth/callback":', url?.substring(0, 100));
    } else if (processedRef.current) {
      console.log('[Callback] ℹ️ URL already processed, skipping');
    }
  }, [url, router]);
  
  // Wait for auth state to update and navigate
  useEffect(() => {
    console.log('[Callback] 🔐 Auth state effect triggered');
    console.log('[Callback] 🔐 isAuthenticated:', isAuthenticated);
    console.log('[Callback] ⚙️ isInitialized:', isInitialized);
    
    if (isAuthenticated) {
      console.log('[Callback] ✅ Authenticated, redirecting to app');
      router.replace('/(tabs)');
      return;
    }
    
    // Wait up to 10 seconds for auth to complete
    const timer = setTimeout(() => {
      if (!isAuthenticated) {
        console.warn('[Callback] ⚠️ Auth not completed after 10s, redirecting to auth');
        router.replace('/auth');
      }
    }, 10000);

    return () => {
      console.log('[Callback] 🧹 Cleaning up auth state timer');
      clearTimeout(timer);
    };
  }, [isAuthenticated, isInitialized, router]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
      <ActivityIndicator size="large" color={colors.accentPrimary} />
      <Text style={{ marginTop: 16, color: colors.textSecondary }}>
        Completing sign in...
      </Text>
    </View>
  );
}
