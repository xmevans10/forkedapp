/**
 * Centralized expo-constants mock for Jest tests
 * Provides configurable extras (including SENTRY_DSN) for tests
 */

// Track the current config state - includes defaults for existing tests
const mockExtra: Record<string, any> = {
  SUPABASE_URL: 'https://test-supabase-url.supabase.co',
  SUPABASE_ANON_KEY: 'test-anon-key',
  BFL_API_KEY: 'test-api-key-12345', // Required for flux tests
  // SENTRY_DSN can be set by individual tests
};

// Export functions to modify the mock during tests
export const setMockExtra = (extra: Record<string, any>) => {
  Object.assign(mockExtra, extra);
};

export const resetMockExtra = () => {
  // Clear existing keys except defaults
  Object.keys(mockExtra).forEach(key => {
    if (key !== 'SUPABASE_URL' && key !== 'SUPABASE_ANON_KEY' && key !== 'BFL_API_KEY') {
      delete mockExtra[key];
    }
  });
  // Reset to defaults
  mockExtra.SUPABASE_URL = 'https://test-supabase-url.supabase.co';
  mockExtra.SUPABASE_ANON_KEY = 'test-anon-key';
  mockExtra.BFL_API_KEY = 'test-api-key-12345';
};

export const getMockExtra = () => ({ ...mockExtra });

// Create the mock object that will be returned by Jest
const mockExpoConstants = {
  default: {
    expoConfig: {
      extra: mockExtra,
    },
  },
};

export default mockExpoConstants.default;