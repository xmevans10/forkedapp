/**
 * Supabase Client Configuration
 * 
 * 🚨 SECURITY NOTE: 
 * - SUPABASE_ANON_KEY is safe to expose (it's public by design)
 * - However, never log full URLs with auth tokens or service role keys
 * - Use Row Level Security (RLS) policies to protect data
 */

import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';

// Get API keys from Expo constants
const SUPABASE_URL = Constants.expoConfig?.extra?.SUPABASE_URL || '';
const SUPABASE_ANON_KEY = Constants.expoConfig?.extra?.SUPABASE_ANON_KEY || '';

// Initialize Supabase client
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Helper to check connection
export const testConnection = async () => {
  try {
    const { data, error } = await supabase.from('users').select('count').limit(1);
    
    if (error && error.code === '42P01') {
      // Table doesn't exist yet - this is expected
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

// Validate that required schema columns exist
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
    // Query recipes table with all metadata columns to verify they exist
    const { data, error } = await supabase
      .from('recipes')
      .select('id, meal_type, spice_level, course_type, custom_tags, caption')
      .limit(1);

    if (error) {
      // Check for column missing error (PostgreSQL error code 42703)
      if (error.code === '42703' || 
          error.message?.includes('meal_type') ||
          error.message?.includes('spice_level') ||
          error.message?.includes('course_type') ||
          error.message?.includes('custom_tags') ||
          error.message?.includes('caption')) {
        console.error('[Schema Health] Missing metadata columns:', error);
        
        // Parse which columns are missing from error message
        const missingColumns: string[] = [];
        if (error.message?.includes('meal_type')) missingColumns.push('meal_type');
        if (error.message?.includes('spice_level')) missingColumns.push('spice_level');
        if (error.message?.includes('course_type')) missingColumns.push('course_type');
        if (error.message?.includes('custom_tags')) missingColumns.push('custom_tags');
        if (error.message?.includes('caption')) missingColumns.push('caption');
        
        return {
          valid: false,
          error: 'Missing metadata columns. Apply migrations 014 and 015 to project xfredxwoohlabzvopfkw.',
          missingColumns,
        };
      }
      
      // Other errors (e.g., table doesn't exist yet) - don't block app
      console.warn('[Schema Health] Non-critical error:', error);
      return { valid: true };
    }

    // Schema is healthy
    return { valid: true };
  } catch (err) {
    console.error('[Schema Health] Validation error:', err);
    // Don't block app on unexpected errors
    return { valid: true };
  }
};

/**
 * Detailed schema verification using information_schema
 * Returns exact column presence for diagnostics display
 */
export const checkSchemaColumns = async (): Promise<DetailedSchemaCheck> => {
  try {
    const { data, error } = await supabase
      .rpc('exec_sql', { 
        query: `
          SELECT column_name 
          FROM information_schema.columns 
          WHERE table_schema = 'public' 
            AND table_name = 'recipes' 
            AND column_name IN ('meal_type', 'spice_level', 'course_type', 'custom_tags', 'caption')
        `
      });

    if (error) {
      console.error('[Schema Check] Error querying information_schema:', error);
      // Fall back to direct query method
      return await checkSchemaColumnsFallback();
    }

    const presentColumns = new Set(data?.map((row: any) => row.column_name) || []);
    
    const columns = {
      meal_type: presentColumns.has('meal_type'),
      spice_level: presentColumns.has('spice_level'),
      course_type: presentColumns.has('course_type'),
      custom_tags: presentColumns.has('custom_tags'),
      caption: presentColumns.has('caption'),
    };
    
    const missingColumns = Object.entries(columns)
      .filter(([_, present]) => !present)
      .map(([col, _]) => col);
    
    return {
      columns,
      allPresent: missingColumns.length === 0,
      missingColumns,
    };
  } catch (err) {
    console.error('[Schema Check] Unexpected error:', err);
    // Fall back to direct query method
    return await checkSchemaColumnsFallback();
  }
};

/**
 * Fallback method: Try to query each column individually
 */
async function checkSchemaColumnsFallback(): Promise<DetailedSchemaCheck> {
  const columns = {
    meal_type: false,
    spice_level: false,
    course_type: false,
    custom_tags: false,
    caption: false,
  };
  
  // Try to query each column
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

/**
 * Check for presence of billing quota functions
 */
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
  
  // Use a test user ID or generate a dummy UUID
  const testUserId = userId || '00000000-0000-0000-0000-000000000000';
  
  // Check can_user_generate_recipe
  try {
    const { error } = await supabase
      .rpc('can_user_generate_recipe', { p_user_id: testUserId });
    
    // Function exists if no PGRST202 error (function not found)
    functions.can_user_generate_recipe = !error || error.code !== 'PGRST202';
  } catch {
    functions.can_user_generate_recipe = false;
  }
  
  // Check can_user_generate_image
  try {
    const { error } = await supabase
      .rpc('can_user_generate_image', { p_user_id: testUserId });
    
    functions.can_user_generate_image = !error || error.code !== 'PGRST202';
  } catch {
    functions.can_user_generate_image = false;
  }
  
  // Check get_user_current_usage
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

