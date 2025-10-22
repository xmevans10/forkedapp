/**
 * Application configuration
 * Loads environment variables and exports them for use throughout the app
 */

// Supabase configuration
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

// OpenAI configuration
export const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';

// Gemini configuration
export const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';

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
  ENABLE_BIOMETRIC_AUTH: false, // Will enable later
  VISUAL_EXTRACTION_V2: true, // New generation pipeline (disable for rollback to legacy)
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

/**
 * Billing & Monetization Configuration
 */
export const BILLING = {
  TIERS: {
    FREE: {
      recipes_quota: 10,
      images_quota: 3,
      unlimited_images: false,
      price_monthly: 0,
      display_name: 'Free',
      stripe_price_id: null,
    },
    PLUS: {
      recipes_quota: 100,
      images_quota: 30,
      unlimited_images: false,
      price_monthly: 7.99,
      display_name: 'Plus',
      stripe_price_id: process.env.EXPO_PUBLIC_STRIPE_PLUS_PRICE_ID || '',
    },
    PRO: {
      recipes_quota: 500,
      images_quota: 999999,
      unlimited_images: true,
      price_monthly: 14.99,
      display_name: 'Pro',
      stripe_price_id: process.env.EXPO_PUBLIC_STRIPE_PRO_PRICE_ID || '',
    },
  },
  FEATURE_FLAGS: {
    MONETIZATION_ENABLED: false, // Toggle for soft launch (disables quota enforcement)
    PAYWALL_ENABLED: true,       // Shows paywall UI even if monetization disabled
    STRIPE_ENABLED: false,       // Enable after Stripe is configured
  },
  COST_ESTIMATES: {
    // Gemini 2.0 Flash Lite (text generation)
    TEXT_INPUT_PER_MILLION: 0.35,   // USD per 1M input tokens
    TEXT_OUTPUT_PER_MILLION: 0.53,  // USD per 1M output tokens
    // Gemini 2.5 Flash Image Preview
    IMAGE_PER_REQUEST: 0.40,        // USD per image request
  },
};
