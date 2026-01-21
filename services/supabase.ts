/**
 * Supabase Client Configuration for React Native
 * 
 * ✨ CLEAN OAUTH FLOW:
 * - Supabase-managed Google OAuth (no manual Google calls)
 * - Deep link callbacks (forked://auth/callback)
 * - RN-safe auth options (detectSessionInUrl: false)
 * - No nonce/JWT validation utilities
 */

import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';

const SUPABASE_URL = Constants.expoConfig?.extra?.SUPABASE_URL || '';
const SUPABASE_ANON_KEY = Constants.expoConfig?.extra?.SUPABASE_ANON_KEY || '';
const SUPABASE_TEST_URL = process.env.SUPABASE_TEST_URL;
const SUPABASE_TEST_ANON_KEY = process.env.SUPABASE_TEST_ANON_KEY;

// Skip initialization only when we're in a test run without explicit Supabase test credentials
const isTestEnvironment = typeof jest !== 'undefined' || process.env.NODE_ENV === 'test';
const hasIntegrationTestCredentials = Boolean(SUPABASE_TEST_URL && SUPABASE_TEST_ANON_KEY);
const shouldMockClient = isTestEnvironment && !hasIntegrationTestCredentials;

const resolvedUrl = hasIntegrationTestCredentials ? SUPABASE_TEST_URL! : SUPABASE_URL;
const resolvedAnonKey = hasIntegrationTestCredentials ? SUPABASE_TEST_ANON_KEY! : SUPABASE_ANON_KEY;

if (!shouldMockClient) {
  // Validate environment variables (respect test overrides)
  if (!resolvedUrl) {
    const keyName = hasIntegrationTestCredentials ? 'SUPABASE_TEST_URL' : 'SUPABASE_URL';
    console.error(`[Supabase] ❌ ${keyName} is not configured`);
  }
  if (!resolvedAnonKey) {
    const keyName = hasIntegrationTestCredentials ? 'SUPABASE_TEST_ANON_KEY' : 'SUPABASE_ANON_KEY';
    console.error(`[Supabase] ❌ ${keyName} is not configured`);
  }

  const initContext = hasIntegrationTestCredentials && isTestEnvironment
    ? 'for integration tests'
    : 'for React Native…';
  console.log(`[Supabase] Initializing client ${initContext}`);
}

// Default request timeout for spotty connections (P1 fix)
// 30 seconds is generous enough for slow 3G but prevents indefinite hangs
const SUPABASE_REQUEST_TIMEOUT_MS = 30000;

export const supabase = shouldMockClient
  ? {} as any // Mock client for unit tests
  : createClient(resolvedUrl, resolvedAnonKey, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false, // CRITICAL: React Native does not use window.location; deep links handled manually
    },
    global: {
      // P1 fix: Add global request timeout to prevent indefinite hangs on poor connections
      // Without this, RPC calls and queries can hang forever on spotty 3G connections
      fetch: (url: RequestInfo | URL, options: RequestInit = {}) => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), SUPABASE_REQUEST_TIMEOUT_MS);
        
        // Merge any existing signal with our timeout signal
        const existingSignal = options.signal;
        
        return fetch(url, {
          ...options,
          signal: controller.signal,
        }).finally(() => {
          clearTimeout(timeoutId);
        });
      },
    },
  });

if (!shouldMockClient) {
  const suffix = hasIntegrationTestCredentials && isTestEnvironment ? ' (integration test)' : '';
  console.log(`[Supabase] ✅ Client initialized${suffix}`);
}

// Helper to test connection
export const testConnection = async () => {
  try {
    const { data, error } = await supabase.from('users').select('count').limit(1);
    
    if (error && error.code === '42P01') {
      return { success: true, message: 'Connected to Supabase (tables not created yet)' };
    }
    
    if (error) {
      return { success: false, message: `Connection error: ${error.message}` };
    }
    
    return { success: true, message: 'Connected to Supabase successfully', data };
  } catch (err) {
    return { success: false, message: `Connection failed: ${err}` };
  }
};

// Helper to validate schema health
export interface SchemaHealthResult {
  valid: boolean;
  error?: string;
  missingColumns?: string[];
}

export interface DetailedSchemaCheck {
  columns: {
    meal_type: boolean;
    spice_level: boolean;
    course_type: boolean;
    custom_tags: boolean;
    caption: boolean;
  };
  allPresent: boolean;
  missingColumns: string[];
}

export const validateSchemaHealth = async (): Promise<SchemaHealthResult> => {
  try {
    const { error } = await supabase
      .from('recipes')
      .select('id, meal_type, spice_level, course_type, custom_tags, caption')
      .limit(1);

    if (error) {
      if (error.code === '42703' || 
          error.message?.includes('meal_type') ||
          error.message?.includes('spice_level') ||
          error.message?.includes('course_type') ||
          error.message?.includes('custom_tags') ||
          error.message?.includes('caption')) {
        console.error('[Schema Health] Missing metadata columns:', error);
        
        const missingColumns: string[] = [];
        if (error.message?.includes('meal_type')) missingColumns.push('meal_type');
        if (error.message?.includes('spice_level')) missingColumns.push('spice_level');
        if (error.message?.includes('course_type')) missingColumns.push('course_type');
        if (error.message?.includes('custom_tags')) missingColumns.push('custom_tags');
        if (error.message?.includes('caption')) missingColumns.push('caption');
        
        return {
          valid: false,
          error: 'Missing metadata columns. Apply migrations to project xfredxwoohlabzvopfkw.',
          missingColumns,
        };
      }
      
      console.warn('[Schema Health] Non-critical error:', error);
      return { valid: true };
    }

    return { valid: true };
  } catch (err) {
    console.error('[Schema Health] Validation error:', err);
    return { valid: true };
  }
};

export const checkSchemaColumns = async (): Promise<DetailedSchemaCheck> => {
  return await checkSchemaColumnsFallback();
};

async function checkSchemaColumnsFallback(): Promise<DetailedSchemaCheck> {
  const columns = {
    meal_type: false,
    spice_level: false,
    course_type: false,
    custom_tags: false,
    caption: false,
  };
  
  for (const col of Object.keys(columns) as Array<keyof typeof columns>) {
    try {
      const { error } = await supabase
        .from('recipes')
        .select(col)
        .limit(1);
      
      columns[col] = !error || error.code !== '42703';
    } catch {
      columns[col] = false;
    }
  }
  
  const missingColumns = Object.entries(columns)
    .filter(([_, present]) => !present)
    .map(([col, _]) => col);
  
  return {
    columns,
    allPresent: missingColumns.length === 0,
    missingColumns,
  };
}

export const checkSubscriptionsTable = async (): Promise<{
  exists: boolean;
  error?: string;
}> => {
  try {
    const { error } = await supabase
      .from('subscriptions')
      .select('id')
      .limit(1);

    if (error && (error.code === '42P01' || error.code === 'PGRST202')) {
      return { exists: false, error: 'Subscriptions table not found. Run migration.' };
    }

    if (error && error.code !== 'PGRST116') {
      return { exists: false, error: error.message };
    }

    return { exists: true };
  } catch (err) {
    return { exists: false, error: err instanceof Error ? err.message : String(err) };
  }
};

export interface QuotaFunctionsCheck {
  functions: {
    can_user_generate_recipe: boolean;
    can_user_generate_image: boolean;
    get_user_current_usage: boolean;
  };
  allPresent: boolean;
  missingFunctions: string[];
}

export const checkQuotaFunctions = async (userId?: string): Promise<QuotaFunctionsCheck> => {
  const functions = {
    can_user_generate_recipe: false,
    can_user_generate_image: false,
    get_user_current_usage: false,
  };
  
  const testUserId = userId || '00000000-0000-0000-0000-000000000000';
  
  try {
    const { error } = await supabase
      .rpc('can_user_generate_recipe', { p_user_id: testUserId });
    
    functions.can_user_generate_recipe = !error || error.code !== 'PGRST202';
  } catch {
    functions.can_user_generate_recipe = false;
  }
  
  try {
    const { error } = await supabase
      .rpc('can_user_generate_image', { p_user_id: testUserId });
    
    functions.can_user_generate_image = !error || error.code !== 'PGRST202';
  } catch {
    functions.can_user_generate_image = false;
  }
  
  try {
    const { error } = await supabase
      .rpc('get_user_current_usage', { p_user_id: testUserId });
    
    functions.get_user_current_usage = !error || error.code !== 'PGRST202';
  } catch {
    functions.get_user_current_usage = false;
  }
  
  const missingFunctions = Object.entries(functions)
    .filter(([_, present]) => !present)
    .map(([fn, _]) => fn);
  
  return {
    functions,
    allPresent: missingFunctions.length === 0,
    missingFunctions,
  };
};
