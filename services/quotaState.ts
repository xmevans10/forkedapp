/**
 * Gemini Quota State Management
 * Tracks API quota failures and manages auto-disable/recovery logic
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { GEMINI_QUOTA } from '@constants/config';
import { logTelemetry } from '@utils/telemetry';

const STORAGE_KEY = 'gemini-quota-state';

export interface QuotaState {
  imageGeneration: {
    consecutiveFailures: number;
    lastFailureTimestamp: number | null;
    autoDisabled: boolean;
  };
  textGeneration: {
    consecutiveFailures: number;
    lastFailureTimestamp: number | null;
  };
}

// Default state template + helpers
const DEFAULT_STATE_TEMPLATE: QuotaState = {
  imageGeneration: {
    consecutiveFailures: 0,
    lastFailureTimestamp: null,
    autoDisabled: false,
  },
  textGeneration: {
    consecutiveFailures: 0,
    lastFailureTimestamp: null,
  },
};

const createDefaultState = (): QuotaState => ({
  imageGeneration: {
    consecutiveFailures: DEFAULT_STATE_TEMPLATE.imageGeneration.consecutiveFailures,
    lastFailureTimestamp: DEFAULT_STATE_TEMPLATE.imageGeneration.lastFailureTimestamp,
    autoDisabled: DEFAULT_STATE_TEMPLATE.imageGeneration.autoDisabled,
  },
  textGeneration: {
    consecutiveFailures: DEFAULT_STATE_TEMPLATE.textGeneration.consecutiveFailures,
    lastFailureTimestamp: DEFAULT_STATE_TEMPLATE.textGeneration.lastFailureTimestamp,
  },
});

const cloneState = (state: QuotaState): QuotaState => ({
  imageGeneration: { ...state.imageGeneration },
  textGeneration: { ...state.textGeneration },
});

export const sanitizeState = (raw: any): QuotaState => {
  if (!raw || typeof raw !== 'object') {
    return createDefaultState();
  }

  const imageGeneration = raw.imageGeneration || {};
  const textGeneration = raw.textGeneration || {};

  return {
    imageGeneration: {
      consecutiveFailures: Number.isFinite(imageGeneration.consecutiveFailures)
        ? Number(imageGeneration.consecutiveFailures)
        : 0,
      lastFailureTimestamp:
        typeof imageGeneration.lastFailureTimestamp === 'number'
          ? imageGeneration.lastFailureTimestamp
          : null,
      autoDisabled: Boolean(imageGeneration.autoDisabled),
    },
    textGeneration: {
      consecutiveFailures: Number.isFinite(textGeneration.consecutiveFailures)
        ? Number(textGeneration.consecutiveFailures)
        : 0,
      lastFailureTimestamp:
        typeof textGeneration.lastFailureTimestamp === 'number'
          ? textGeneration.lastFailureTimestamp
          : null,
    },
  };
};

// In-memory cache to avoid excessive AsyncStorage reads
export let cachedState: QuotaState | null = null;

// Track last known user ID to detect user changes
let lastKnownUserId: string | null = null;

/**
 * Check if user has changed and reset quota state if needed
 * This prevents cross-user contamination of auto-disabled state
 */
export async function checkAndResetForUserChange(userId: string): Promise<void> {
  if (lastKnownUserId && lastKnownUserId !== userId) {
    console.log('[QuotaState] User changed, resetting quota state', {
      previousUser: lastKnownUserId.substring(0, 8) + '...',
      newUser: userId.substring(0, 8) + '...',
    });
    await resetQuotaState();
    logTelemetry('quota_state_reset_user_change', {
      timestamp: Date.now(),
    });
  }
  lastKnownUserId = userId;
}

/**
 * Clear the last known user ID (call on sign out)
 */
export function clearLastKnownUserId(): void {
  lastKnownUserId = null;
}

/**
 * Load quota state from AsyncStorage
 */
async function loadState(): Promise<QuotaState> {
  if (cachedState) {
    return cachedState;
  }

  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = sanitizeState(JSON.parse(stored));
      cachedState = parsed;
      return cachedState;
    }
  } catch (error) {
    console.error('[QuotaState] Failed to load state:', error);
  }

  cachedState = createDefaultState();
  return cachedState;
}

/**
 * Save quota state to AsyncStorage
 */
async function saveState(state: QuotaState): Promise<void> {
  try {
    const stateClone = cloneState(state);
    cachedState = stateClone;
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(stateClone));
  } catch (error) {
    console.error('[QuotaState] Failed to save state:', error);
  }
}

/**
 * Record a quota failure for image generation
 */
export async function recordImageFailure(): Promise<void> {
  const state = await loadState();
  const now = Date.now();

  state.imageGeneration.consecutiveFailures += 1;
  state.imageGeneration.lastFailureTimestamp = now;

  // Check if threshold reached
  if (
    state.imageGeneration.consecutiveFailures >= GEMINI_QUOTA.MAX_QUOTA_FAILURES &&
    !state.imageGeneration.autoDisabled
  ) {
    state.imageGeneration.autoDisabled = true;
    console.warn(
      `[QuotaState] Auto-disabled image generation after ${state.imageGeneration.consecutiveFailures} failures`
    );
    logTelemetry('gemini_auto_disabled', {
      modelType: 'image',
      failures: state.imageGeneration.consecutiveFailures,
      timestamp: now,
    });
  }

  await saveState(state);
}

/**
 * Record a quota failure for text generation
 */
export async function recordTextFailure(): Promise<void> {
  const state = await loadState();
  const now = Date.now();

  state.textGeneration.consecutiveFailures += 1;
  state.textGeneration.lastFailureTimestamp = now;

  await saveState(state);
}

/**
 * Record a successful image generation (resets failure counter)
 */
export async function recordImageSuccess(): Promise<void> {
  const state = await loadState();

  if (state.imageGeneration.consecutiveFailures > 0 || state.imageGeneration.autoDisabled) {
  }

  state.imageGeneration.consecutiveFailures = 0;
  state.imageGeneration.autoDisabled = false;

  await saveState(state);
}

/**
 * Record a successful text generation (resets failure counter)
 */
export async function recordTextSuccess(): Promise<void> {
  const state = await loadState();

  state.textGeneration.consecutiveFailures = 0;

  await saveState(state);
}

/**
 * Synchronize local quota state with remote entitlements.
 * Used after billing confirms the user may generate images.
 */
export async function syncQuotaFromEntitlements(source: 'billing' | 'diagnostics' = 'billing'): Promise<void> {
  const state = await loadState();

  if (state.imageGeneration.autoDisabled || state.imageGeneration.consecutiveFailures > 0) {
  }

  state.imageGeneration.autoDisabled = false;
  state.imageGeneration.consecutiveFailures = 0;
  state.imageGeneration.lastFailureTimestamp = null;

  await saveState(state);

  logTelemetry('gemini_quota_synced', {
    source,
    timestamp: Date.now(),
  });
}

/**
 * Check if image generation is currently allowed
 * Handles auto-recovery after cooldown period
 */
export async function isImageGenerationAllowed(): Promise<{
  allowed: boolean;
  reason?: string;
  nextRetryTime?: number;
}> {
  // Check feature flag first
  if (!GEMINI_QUOTA.IMAGE_GENERATION_ENABLED) {
    return {
      allowed: false,
      reason: 'manually-disabled',
    };
  }

  const state = await loadState();

  // If not auto-disabled, allow
  if (!state.imageGeneration.autoDisabled) {
    return { allowed: true };
  }

  // Check if cooldown period has elapsed
  const now = Date.now();
  const lastFailure = state.imageGeneration.lastFailureTimestamp || 0;
  const elapsed = now - lastFailure;

  if (elapsed >= GEMINI_QUOTA.COOLDOWN_MS) {
    // Cooldown elapsed - auto-recover
    state.imageGeneration.autoDisabled = false;
    state.imageGeneration.consecutiveFailures = 0;
    await saveState(state);

    logTelemetry('gemini_auto_recovery_attempt', {
      modelType: 'image',
      cooldownElapsed: elapsed,
      timestamp: now,
    });

    return { allowed: true };
  }

  // Still in cooldown
  const nextRetryTime = lastFailure + GEMINI_QUOTA.COOLDOWN_MS;
  return {
    allowed: false,
    reason: 'quota-cooldown',
    nextRetryTime,
  };
}

/**
 * Get the next retry time for image generation
 */
export async function getNextRetryTime(): Promise<number | null> {
  const state = await loadState();

  if (!state.imageGeneration.autoDisabled || !state.imageGeneration.lastFailureTimestamp) {
    return null;
  }

  return state.imageGeneration.lastFailureTimestamp + GEMINI_QUOTA.COOLDOWN_MS;
}

/**
 * Get current quota state (for diagnostics)
 */
export async function getQuotaState(): Promise<QuotaState> {
  const state = await loadState();
  return cloneState(state);
}

/**
 * Reset quota state (for manual recovery)
 */
export async function resetQuotaState(): Promise<void> {
  const resetState = createDefaultState();
  cachedState = resetState; // Clear cache and set to reset state
  await saveState(resetState);

  logTelemetry('gemini_quota_manual_reset', {
    timestamp: Date.now(),
  });
}

/**
 * Force enable image generation (override auto-disable)
 */
export async function forceEnableImageGeneration(): Promise<void> {
  const state = await loadState();

  state.imageGeneration.autoDisabled = false;
  state.imageGeneration.consecutiveFailures = 0;

  await saveState(state);

  logTelemetry('gemini_force_enabled', {
    modelType: 'image',
    timestamp: Date.now(),
  });
}
