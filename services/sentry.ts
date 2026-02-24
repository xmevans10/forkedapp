/**
 * Sentry Error Monitoring Integration
 * Tracks crashes, errors, and performance metrics
 */

import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';

// Get Sentry DSN from environment (read dynamically to allow testing)
let getSentryDSN = () => Constants.expoConfig?.extra?.SENTRY_DSN || '';

const REDACTED_VALUE = '[redacted]';

const SENSITIVE_KEYS = [
  'authorization',
  'cookie',
  'password',
  'token',
  'access_token',
  'refresh_token',
  'id_token',
  'code',
  'secret',
  'api_key',
  'apikey',
  'session',
];

function redactString(value: string): string {
  if (!value) return value;
  const redactedEmail = value.replace(
    /([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g,
    REDACTED_VALUE
  );

  const redactedTokens = redactedEmail.replace(
    /(access_token|refresh_token|id_token|token|code)=([^&\s]+)/gi,
    (_, key) => `${key}=${REDACTED_VALUE}`
  );

  return redactedTokens.replace(
    /(Bearer|Token)\s+[A-Za-z0-9._-]+/gi,
    (_, scheme) => `${scheme} ${REDACTED_VALUE}`
  );
}

function sanitizeKeyValue(key: string, value: unknown): unknown {
  const lowerKey = key.toLowerCase();
  if (SENSITIVE_KEYS.some((sensitiveKey) => lowerKey.includes(sensitiveKey))) {
    return REDACTED_VALUE;
  }

  if (typeof value === 'string') return redactString(value);
  return sanitizeValue(value);
}

function sanitizeValue(value: unknown, depth: number = 0): unknown {
  if (depth > 5) return value;
  if (typeof value === 'string') return redactString(value);
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1));
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    return entries.reduce<Record<string, unknown>>((acc, [key, val]) => {
      acc[key] = sanitizeKeyValue(key, val);
      return acc;
    }, {});
  }
  return value;
}

function sanitizeUrl(url?: string): string | undefined {
  if (!url) return url;
  try {
    const parsedUrl = new URL(url);
    parsedUrl.search = '';
    return parsedUrl.toString();
  } catch {
    return redactString(url);
  }
}

function sanitizeEvent(event: Sentry.Event): Sentry.Event {
  const sanitized = { ...event } as Sentry.Event;

  if (sanitized.request?.url) {
    sanitized.request = {
      ...sanitized.request,
      url: sanitizeUrl(sanitized.request.url),
      headers: sanitizeValue(sanitized.request.headers) as Record<string, string>,
      cookies: undefined,
    };
  }

  if (sanitized.user) {
    sanitized.user = {
      id: sanitized.user.id,
      username: sanitized.user.username,
    };
  }

  if (sanitized.breadcrumbs) {
    sanitized.breadcrumbs = sanitized.breadcrumbs.map((breadcrumb) => ({
      ...breadcrumb,
      message: breadcrumb.message ? redactString(breadcrumb.message) : breadcrumb.message,
      data: sanitizeValue(breadcrumb.data) as Record<string, unknown>,
    }));
  }

  if (sanitized.extra) {
    sanitized.extra = sanitizeValue(sanitized.extra) as Record<string, unknown>;
  }

  if (sanitized.contexts) {
    sanitized.contexts = sanitizeValue(sanitized.contexts) as Record<string, unknown>;
  }

  return sanitized;
}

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

  Sentry.init({
    dsn: SENTRY_DSN,
    sendDefaultPii: false,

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

      return sanitizeEvent(event);
    },
    beforeBreadcrumb(breadcrumb) {
      return {
        ...breadcrumb,
        message: breadcrumb.message ? redactString(breadcrumb.message) : breadcrumb.message,
        data: sanitizeValue(breadcrumb.data) as Record<string, unknown>,
      };
    },
  });

  if (__DEV__) {
    console.log('✅ Sentry initialized successfully');
  }
}

/**
 * Set user context for error tracking
 */
export function setSentryUser(userId: string, email?: string, username?: string) {
  Sentry.setUser({
    id: userId,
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
  return Sentry.startSpan({ name, op }, () => { });
}

export default Sentry;



