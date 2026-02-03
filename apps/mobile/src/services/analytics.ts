import { PostHog } from 'posthog-react-native';
import type { PostHogEventProperties } from '@posthog/core';

import { getPublicEnv } from '@/config/env';
import { log } from '@/lib/logger';

let client: PostHog | null = null;

export function initAnalytics() {
  if (__DEV__) return;

  const envResult = getPublicEnv();
  if (!envResult.ok) return;

  const { posthogKey, posthogHost } = envResult.env;
  if (!posthogKey) return;

  client = new PostHog(posthogKey, {
    host: posthogHost,
  });

  log.info('PostHog initialized');
}

export function identify(userId: string, properties?: PostHogEventProperties) {
  client?.identify(userId, properties);
}

export function track(event: string, properties?: PostHogEventProperties) {
  client?.capture(event, properties);
}

export function resetAnalytics() {
  client?.reset();
}
