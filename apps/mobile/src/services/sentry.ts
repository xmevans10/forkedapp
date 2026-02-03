import * as Sentry from '@sentry/react-native';

import { getPublicEnv } from '@/config/env';
import { log } from '@/lib/logger';

let initialized = false;

export function initSentry() {
  if (initialized) return;
  initialized = true;

  const envResult = getPublicEnv();
  const dsn = envResult.ok ? envResult.env.sentryDsn : '';

  if (!dsn) {
    log.info('Sentry disabled (no DSN configured)');
    return;
  }

  Sentry.init({
    dsn,
    enableAutoSessionTracking: true,
    enableNative: true,
    debug: __DEV__,
  });

  log.info('Sentry initialized');
}

export function captureException(error: unknown, context?: Record<string, unknown>) {
  try {
    if (context) {
      Sentry.setContext('context', context);
    }
    Sentry.captureException(error);
  } catch {
    // ignore
  }
}

export function setSentryUser(user: { id: string; email?: string | null } | null) {
  if (!user) {
    Sentry.setUser(null);
    return;
  }

  Sentry.setUser({
    id: user.id,
    email: user.email ?? undefined,
  });
}
