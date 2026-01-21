/**
 * Application configuration
 * Loads environment variables and exports them for use throughout the app
 */

// Supabase configuration
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

// Diagnostics token for accessing diagnostics-env-status edge function
// This should be set via EXPO_PUBLIC_DIAGNOSTICS_TOKEN environment variable
// Only available in dev builds or for authorized diagnostic screens
export const DIAGNOSTICS_TOKEN = __DEV__ ? (process.env.EXPO_PUBLIC_DIAGNOSTICS_TOKEN || '') : '';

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

// Bot configuration
export const BOT_USER_ID = process.env.BOT_USER_ID || 'facbfa0d-60b0-43c2-8fb2-28d8192f5670';

// Feature flags (can be toggled for testing)
export const FEATURES = {
  ENABLE_ANALYTICS: false, // Will enable later
  ENABLE_PUSH_NOTIFICATIONS: false, // Will enable later
  ENABLE_BIOMETRIC_AUTH: true, // Biometric authentication enabled
  VISUAL_EXTRACTION_V2: true, // New generation pipeline (disable for rollback to legacy)
  ENABLE_DEV_SETTINGS: __DEV__, // Show dev-only settings in settings screen
  USE_JOB_BASED_GENERATION: true, // Use resilient job queue for generation
  DEV_TOOLS: false, // Dev tools access (gated by PostHog + username check)
  ENABLE_TEST_PAYWALL_BUTTON: false, // Test paywall button in settings (gated by PostHog)
};

// Gemini quota management
export const GEMINI_QUOTA = {
  // Feature flag to enable/disable image generation
  IMAGE_GENERATION_ENABLED: true,
  // Number of consecutive 429 failures before auto-disabling
  MAX_QUOTA_FAILURES: 3,
  // Cooldown period in milliseconds (1 hour = 3600000ms)
  COOLDOWN_MS: 3600000,
};

// Gemini model configuration with environment variable overrides
// IMPORTANT: Requires a PAID API key linked to billing-enabled GCP project (gen-lang-client-0269617481)
// Free-tier API keys will get "limit: 0" errors for image generation models
export const GEMINI_MODELS = {
  // Text generation models (cheapest to most capable)
  TEXT_PRIMARY: process.env.EXPO_PUBLIC_GEMINI_TEXT_MODEL || 'gemini-2.0-flash-lite',
  TEXT_FALLBACK_1: process.env.EXPO_PUBLIC_GEMINI_TEXT_FALLBACK_1 || 'gemini-2.5-flash-lite',
  TEXT_FALLBACK_2: process.env.EXPO_PUBLIC_GEMINI_TEXT_FALLBACK_2 || 'gemini-2.0-flash',
  
  // DEPRECATED: Gemini image generation replaced with Flux1.1 Pro
  // Kept for reference only
  IMAGE_PRIMARY: process.env.EXPO_PUBLIC_GEMINI_IMAGE_MODEL || 'gemini-2.0-flash-exp-image-generation',
  IMAGE_FALLBACK: process.env.EXPO_PUBLIC_GEMINI_IMAGE_FALLBACK || 'gemini-1.5-pro',
};

/**
 * Black Forest Labs Flux Configuration
 */
export const FLUX_MODELS = {
  IMAGE_GENERATION: 'flux-pro-1.1',
  API_ENDPOINT: 'https://api.bfl.ai/v1',
  DEFAULT_WIDTH: 1024,
  DEFAULT_HEIGHT: 1024,
  POLL_INTERVAL_MS: 500,
  MAX_POLL_ATTEMPTS: 60, // 30 seconds
};
