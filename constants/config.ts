/**
 * Application configuration
 * Loads environment variables and exports them for use throughout the app
 */

// Supabase configuration
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

// OpenAI configuration
export const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';

// App configuration
export const APP_NAME = 'forked';
export const APP_VERSION = '1.0.0';

// API timeouts (in milliseconds)
export const API_TIMEOUT = {
  DEFAULT: 10000, // 10 seconds
  GENERATION: 30000, // 30 seconds for AI generation
  UPLOAD: 15000, // 15 seconds for file uploads
};

// Pagination defaults
export const PAGINATION = {
  FEED_PAGE_SIZE: 20,
  EXPLORE_PAGE_SIZE: 20,
  PROFILE_PAGE_SIZE: 12,
};

// Validation constants
export const VALIDATION = {
  MIN_PASSWORD_LENGTH: 6,
  MAX_BIO_LENGTH: 200,
  MAX_PROMPT_LENGTH: 500,
  MIN_USERNAME_LENGTH: 3,
  MAX_USERNAME_LENGTH: 20,
};

// Feature flags (can be toggled for testing)
export const FEATURES = {
  ENABLE_ANALYTICS: false, // Will enable later
  ENABLE_PUSH_NOTIFICATIONS: false, // Will enable later
  ENABLE_BIOMETRIC_AUTH: false, // Will enable later
};

