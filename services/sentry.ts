/**
 * Sentry Error Monitoring Integration
 * Tracks crashes, errors, and performance metrics
 */

import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';

// Get Sentry DSN from environment (read dynamically to allow testing)
let getSentryDSN = () => Constants.expoConfig?.extra?.SENTRY_DSN || '';

// Export for testing - allows overriding the DSN getter in tests
export const __testSetSentryDSN = (dsn: string) => {
  getSentryDSN = () => dsn;
};

// Export for testing - restores original DSN getter
export const __testResetSentryDSN = () => {
  getSentryDSN = () => Constants.expoConfig?.extra?.SENTRY_DSN || '';
};

// Export for testing - get current DSN value
export const __testGetSentryDSN = () => getSentryDSN();

/**
 * Validate Sentry configuration
 */
export function validateSentryConfig(dsn?: string) {
  const SENTRY_DSN = dsn !== undefined ? dsn : getSentryDSN();
  if (!SENTRY_DSN) {
    return { valid: false, error: 'SENTRY_DSN is not configured' };
  }

  // Basic DSN format validation: should contain @ and / (Sentry DSN structure)
  if (!SENTRY_DSN.includes('@') || !SENTRY_DSN.includes('/')) {
    return { valid: false, error: 'SENTRY_DSN format appears invalid (should contain @ and /)' };
  }

  return { valid: true };
}

// Initialize Sentry (only if DSN is configured)
export function initSentry(dsn?: string) {
  const SENTRY_DSN = dsn !== undefined ? dsn : getSentryDSN();

  // In development, allow missing DSN but warn
  if (__DEV__ && !SENTRY_DSN) {
    console.warn('⚠️ Sentry DSN not configured. Error monitoring disabled.');
    return;
  }

  // In production, require DSN
  if (!__DEV__ && !SENTRY_DSN) {
    throw new Error(
      '❌ SENTRY_DSN is required for production builds. ' +
      'Set EXPO_PUBLIC_SENTRY_DSN in your environment variables. ' +
      'See docs/setup/ENVIRONMENT_SETUP.md for configuration instructions.'
    );
  }

  Sentry.init({
    dsn: SENTRY_DSN,
    
    // Enable automatic session tracking
    enableAutoSessionTracking: true,
    
    // Sessions close after app is 10 seconds in the background
    sessionTrackingIntervalMillis: 10000,
    
    // Enable performance monitoring
    tracesSampleRate: 1.0, // 100% of transactions for development (reduce in production)
    
    // Capture 100% of errors
    sampleRate: 1.0,
    
    // Enable native crash reporting (iOS/Android)
    enableNative: true,
    
    // Enable app hang tracking
    enableAppHangTracking: true,
    
    // Debug mode (disable in production)
    debug: __DEV__,
    
    // Environment
    environment: __DEV__ ? 'development' : 'production',
    
    // Release version
    release: Constants.expoConfig?.version || '1.0.0',
    
    // Dist (build number)
    dist: Constants.expoConfig?.ios?.buildNumber || 
          Constants.expoConfig?.android?.versionCode?.toString() || 
          '1',
    
    
    // Before send hook (filter/modify events)
    beforeSend(event, hint) {
      // Filter out certain errors if needed
      if (event.exception) {
        const error = hint.originalException;
        
        // Example: Ignore network errors in development
        if (__DEV__ && error instanceof Error && error.message.includes('Network')) {
          return null;
        }
      }
      
      return event;
    },
  });

  console.log('✅ Sentry initialized successfully');
}

/**
 * Set user context for error tracking
 */
export function setSentryUser(userId: string, email?: string, username?: string) {
  Sentry.setUser({
    id: userId,
    email,
    username,
  });
}

/**
 * Clear user context (on logout)
 */
export function clearSentryUser() {
  Sentry.setUser(null);
}

/**
 * Add breadcrumb for user action tracking
 */
export function addBreadcrumb(category: string, message: string, data?: Record<string, any>) {
  Sentry.addBreadcrumb({
    category,
    message,
    data,
    level: 'info',
  });
}

/**
 * Manually capture an exception
 */
export function captureException(error: Error, context?: Record<string, any>) {
  if (context) {
    Sentry.setContext('additional', context);
  }
  Sentry.captureException(error);
}

/**
 * Manually capture a message
 */
export function captureMessage(message: string, level: 'info' | 'warning' | 'error' = 'info') {
  Sentry.captureMessage(message, level);
}

/**
 * Start a performance span
 */
export function startSpan(name: string, op: string) {
  return Sentry.startSpan({ name, op }, () => {});
}

export default Sentry;



