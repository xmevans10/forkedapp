/**
 * Secure storage helpers for auth credentials and session metadata.
 * Uses Expo SecureStore (Keychain / Keystore) to persist tokens with device-level encryption.
 *
 * ⚠️ Never log the stored values. Keep telemetry token-free.
 */

import * as SecureStore from 'expo-secure-store';
import type { Session } from '@supabase/supabase-js';

const ACCESS_TOKEN_KEY = 'forked.auth.accessToken';
const REFRESH_TOKEN_KEY = 'forked.auth.refreshToken';
const SESSION_METADATA_KEY = 'forked.auth.sessionMetadata';

const SECURE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainService: 'com.forked.auth',
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

/**
 * Store an access token securely.
 */
export async function saveAuthToken(token: string): Promise<void> {
  if (!token) return;
  try {
    await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, token, SECURE_OPTIONS);
  } catch (error) {
    console.error('[SecureStorage] Failed to persist access token:', error);
  }
}

/**
 * Retrieve the stored access token.
 */
export async function getAuthToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(ACCESS_TOKEN_KEY, SECURE_OPTIONS);
  } catch (error) {
    console.error('[SecureStorage] Failed to read access token:', error);
    return null;
  }
}

/**
 * Remove the stored access token.
 */
export async function clearAuthToken(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY, SECURE_OPTIONS);
  } catch (error) {
    console.error('[SecureStorage] Failed to clear access token:', error);
  }
}

/**
 * Store a refresh token securely.
 */
export async function saveRefreshToken(token: string): Promise<void> {
  if (!token) return;
  try {
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token, SECURE_OPTIONS);
  } catch (error) {
    console.error('[SecureStorage] Failed to persist refresh token:', error);
  }
}

/**
 * Retrieve the stored refresh token.
 */
export async function getRefreshToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(REFRESH_TOKEN_KEY, SECURE_OPTIONS);
  } catch (error) {
    console.error('[SecureStorage] Failed to read refresh token:', error);
    return null;
  }
}

/**
 * Remove the stored refresh token.
 */
export async function clearRefreshToken(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY, SECURE_OPTIONS);
  } catch (error) {
    console.error('[SecureStorage] Failed to clear refresh token:', error);
  }
}

/**
 * Helper to trim the Supabase session so it fits within SecureStore limits.
 */
function trimSession(session: Session): Record<string, unknown> {
  return {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_at: session.expires_at,
    expires_in: session.expires_in,
    token_type: session.token_type,
  };
}

/**
 * Store lightweight session metadata for quick recovery.
 */
export async function saveSessionMetadata(session: Session): Promise<void> {
  try {
    const trimmed = JSON.stringify(trimSession(session));
    await SecureStore.setItemAsync(SESSION_METADATA_KEY, trimmed, SECURE_OPTIONS);
  } catch (error) {
    console.error('[SecureStorage] Failed to persist session metadata:', error);
  }
}

/**
 * Read previously saved session metadata (if any).
 */
export async function getSessionMetadata(): Promise<Record<string, unknown> | null> {
  try {
    const value = await SecureStore.getItemAsync(SESSION_METADATA_KEY, SECURE_OPTIONS);
    if (!value) {
      return null;
    }
    return JSON.parse(value) as Record<string, unknown>;
  } catch (error) {
    console.error('[SecureStorage] Failed to read session metadata:', error);
    return null;
  }
}

/**
 * Clear all stored auth credentials.
 */
export async function clearSessionStorage(): Promise<void> {
  await Promise.allSettled([
    clearAuthToken(),
    clearRefreshToken(),
    (async () => {
      try {
        await SecureStore.deleteItemAsync(SESSION_METADATA_KEY, SECURE_OPTIONS);
      } catch (error) {
        console.error('[SecureStorage] Failed to clear session metadata:', error);
      }
    })(),
  ]);
}

export const SECURE_STORAGE_KEYS = {
  ACCESS_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  SESSION_METADATA_KEY,
} as const;
