import { createClient, type SupabaseClient, type SupportedStorage } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';

import { getPublicEnv } from '@/config/env';
import { log } from '@/lib/logger';

const SECURE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainService: 'com.forkedapp.auth',
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

const SECURESTORE_SOFT_LIMIT_BYTES = 1800;

function safeTrimSupabaseSession(value: string): string {
  if (value.length <= SECURESTORE_SOFT_LIMIT_BYTES) return value;

  try {
    const session = JSON.parse(value) as unknown;
    const sessionObj = typeof session === 'object' && session !== null ? (session as Record<string, unknown>) : {};
    const userValue = sessionObj.user;
    const userObj =
      typeof userValue === 'object' && userValue !== null ? (userValue as Record<string, unknown>) : null;

    const trimmed = {
      access_token: sessionObj.access_token,
      refresh_token: sessionObj.refresh_token,
      expires_at: sessionObj.expires_at,
      expires_in: sessionObj.expires_in,
      token_type: sessionObj.token_type,
      user: userObj ? { id: userObj.id, email: userObj.email } : undefined,
    };

    const trimmedString = JSON.stringify(trimmed);
    if (trimmedString.length <= SECURESTORE_SOFT_LIMIT_BYTES) {
      return trimmedString;
    }

    // Last resort: store tokens only.
    return JSON.stringify({
      access_token: sessionObj.access_token,
      refresh_token: sessionObj.refresh_token,
      expires_at: sessionObj.expires_at,
      expires_in: sessionObj.expires_in,
      token_type: sessionObj.token_type,
    });
  } catch {
    // If parsing fails, store a minimal payload to avoid crashing SecureStore.
    return '';
  }
}

const secureStoreAdapter: SupportedStorage = {
  getItem: async (key: string) => {
    try {
      return await SecureStore.getItemAsync(key, SECURE_OPTIONS);
    } catch (error) {
      log.warn('SecureStore getItem failed', { key, error: error instanceof Error ? error.message : String(error) });
      return null;
    }
  },
  setItem: async (key: string, value: string) => {
    try {
      const safeValue = safeTrimSupabaseSession(value);
      if (!safeValue) {
        await SecureStore.deleteItemAsync(key, SECURE_OPTIONS);
        return;
      }
      await SecureStore.setItemAsync(key, safeValue, SECURE_OPTIONS);
    } catch (error) {
      log.warn('SecureStore setItem failed', { key, error: error instanceof Error ? error.message : String(error) });
    }
  },
  removeItem: async (key: string) => {
    try {
      await SecureStore.deleteItemAsync(key, SECURE_OPTIONS);
    } catch (error) {
      log.warn('SecureStore removeItem failed', { key, error: error instanceof Error ? error.message : String(error) });
    }
  },
};

let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (client) return client;

  const envResult = getPublicEnv();
  if (!envResult.ok) {
    throw new Error(`Missing EXPO_PUBLIC_* env: ${envResult.error}`);
  }

  const { supabaseUrl, supabaseAnonKey } = envResult.env;

  client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      storage: secureStoreAdapter,
    },
    global: {
      fetch: (url: RequestInfo | URL, options: RequestInit = {}) => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 30_000);
        return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timeoutId));
      },
    },
  });

  return client;
}
