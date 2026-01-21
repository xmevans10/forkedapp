/**
 * OAuth Callback Handler
 * 
 * Handles OAuth callbacks from Google/Apple sign-in flows
 * Processes deep link URL and waits for auth state to update
 * 
 * P0 Fix: Uses abort controller pattern instead of fixed timeout to prevent
 * race conditions where auth processing outlasts the timeout
 */

import { useEffect, useRef, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useRouter, usePathname, useLocalSearchParams } from 'expo-router';
import { useURL } from 'expo-linking';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores';
import { handleOAuthCallback } from '@services/auth';
import { log } from '@lib/logger';

export default function AuthCallbackScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { isAuthenticated, isInitialized } = useAuthStore();
  const url = useURL();
  const pathname = usePathname();
  const params = useLocalSearchParams();
  const processedRef = useRef(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingError, setProcessingError] = useState<string | null>(null);
  const isMountedRef = useRef(true);
  
  // Track component mount state to prevent state updates after unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);
  
  // Debug: Log component mount and all URL-related info (dev only via log.debug)
  useEffect(() => {
    log.debug('[Callback] Component mounted', {
      pathname,
      hasUrl: !!url,
      paramKeys: Object.keys(params),
      isAuthenticated,
      isInitialized,
    });
  }, []);
  
  // Process deep link URL immediately on mount and when URL changes
  useEffect(() => {
    log.debug('[Callback] URL effect triggered', { hasUrl: !!url, processed: processedRef.current });
    
    if (url && url.includes('auth/callback') && !processedRef.current) {
      processedRef.current = true;
      setIsProcessing(true);
      setProcessingError(null);
      log.debug('[Callback] Processing deep link URL');
      
      handleOAuthCallback(url)
        .then(() => {
          if (isMountedRef.current) {
            log.debug('[Callback] OAuth callback processed successfully');
            setIsProcessing(false);
          }
        })
        .catch((error) => {
          log.error('[Callback] Error processing callback', { error: error instanceof Error ? error.message : String(error) });
          if (isMountedRef.current) {
            setIsProcessing(false);
            setProcessingError(error instanceof Error ? error.message : 'Authentication failed');
            // Redirect to auth screen after brief delay to show error
            setTimeout(() => {
              if (isMountedRef.current) {
                log.debug('[Callback] Redirecting to /auth due to error');
                router.replace('/auth');
              }
            }, 1500);
          }
        });
    } else if (!url) {
      log.debug('[Callback] No URL from useURL() hook');
    } else if (!url.includes('auth/callback')) {
      log.debug('[Callback] URL does not contain auth/callback');
    } else if (processedRef.current) {
      log.debug('[Callback] URL already processed, skipping');
    }
  }, [url, router]);
  
  // Navigate when authenticated - this is the primary success path
  // No fixed timeout - we rely on auth state change from the callback
  useEffect(() => {
    log.debug('[Callback] Auth state effect', { isAuthenticated, isInitialized });
    
    if (isAuthenticated) {
      log.debug('[Callback] Authenticated, redirecting to app');
      router.replace('/(tabs)');
      return;
    }
    
    // Only set a safety timeout if we're not actively processing
    // This prevents the timeout from firing during slow network conditions
    if (!isProcessing && isInitialized && !processingError) {
      // Short timeout for edge case: initialized but not processing and not authenticated
      // This handles the case where the callback screen is opened without a valid URL
      const timer = setTimeout(() => {
        if (isMountedRef.current && !isAuthenticated && !isProcessing) {
          log.warn('[Callback] No auth activity detected, redirecting to auth');
          router.replace('/auth');
        }
      }, 5000);

      return () => {
        clearTimeout(timer);
      };
    }
    
    return undefined;
  }, [isAuthenticated, isInitialized, isProcessing, processingError, router]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
      <ActivityIndicator size="large" color={colors.accentPrimary} />
      <Text style={{ marginTop: 16, color: colors.textSecondary }}>
        {processingError ? 'Sign in failed. Redirecting...' : 'Completing sign in...'}
      </Text>
    </View>
  );
}
