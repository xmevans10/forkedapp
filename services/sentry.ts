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

  // Allow missing DSN in both development and production, but warn
  if (!SENTRY_DSN) {
    console.warn(
      '⚠️ Sentry DSN not configured. Error monitoring disabled. ' +
      'Set EXPO_PUBLIC_SENTRY_DSN in your environment variables. ' +
      'See docs/setup/ENVIRONMENT_SETUP.md for configuration instructions.'
    );
    return;
  }

  const appVersion = Constants.expoConfig?.version || '1.0.0';
  const appSlug = Constants.expoConfig?.slug;
  const buildNumber =
    Constants.expoConfig?.ios?.buildNumber ||
    Constants.expoConfig?.android?.versionCode?.toString() ||
    '1';
  const releaseName = appSlug ? `${appSlug}@${appVersion}` : appVersion;

  Sentry.init({
    dsn: SENTRY_DSN,

    // Enable automatic session tracking
    enableAutoSessionTracking: true,

    // Sessions close after app is 10 seconds in the background
    sessionTrackingIntervalMillis: 10000,

    // Enable performance monitoring
    tracesSampleRate: __DEV__ ? 1.0 : 0.1, // 10% in production, 100% in development

    // Capture 100% of errors
    sampleRate: 1.0,

    // Enable native crash reporting (iOS/Android)
    enableNative: true,

    // Enable app hang tracking
    enableAppHangTracking: true,

    // Debug mode (disabled to reduce console noise - tracing still works)
    debug: false,

    // Environment
    environment: __DEV__ ? 'development' : 'production',

    // Release version (aligned with Sentry releases)
    release: releaseName,

    // Dist (build number)
    dist: buildNumber,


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
 * Start a performance span for async operations
 * Usage: await startSpan('recipe_generation', 'ai.generate', async () => { ... });
 */
export async function startSpan<T>(
  name: string,
  op: string,
  callback: () => Promise<T>
): Promise<T> {
  return Sentry.startSpan({ name, op }, callback);
}

/**
 * Start a performance span for sync operations
 * Usage: startSpanSync('parse_json', 'json.parse', () => { ... });
 */
export function startSpanSync<T>(name: string, op: string, callback: () => T): T {
  return Sentry.startSpan({ name, op }, callback);
}

export default Sentry;



