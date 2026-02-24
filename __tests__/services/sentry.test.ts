/**
 * Sentry service tests
 * Verifies Sentry initialization and configuration validation
 */

import { initSentry, validateSentryConfig } from '@services/sentry';

// Mock Sentry
jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  setUser: jest.fn(),
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  addBreadcrumb: jest.fn(),
  startSpan: jest.fn(),
}));

// Mock expo-constants
var mockExtra: Record<string, any> = {};
jest.mock('expo-constants', () => ({
  default: {
    expoConfig: {
      extra: mockExtra,
    },
  },
}));

describe('Sentry Service', () => {
  const mockSentry = require('@sentry/react-native');

  beforeEach(() => {
    jest.clearAllMocks();
    // Reset to default empty config
    mockExtra = {};
  });

  describe('validateSentryConfig', () => {
    it('should return valid when DSN is properly configured', () => {
      const result = validateSentryConfig('https://test@sentry.io/123');

      expect(result.valid).toBe(true);
    });

    it('should return invalid when DSN is missing', () => {
      const result = validateSentryConfig('');

      expect(result.valid).toBe(false);
      expect(result.error).toContain('SENTRY_DSN is not configured');
    });

    it('should return invalid when DSN format is incorrect', () => {
      const result = validateSentryConfig('invalid-dsn');

      expect(result.valid).toBe(false);
      expect(result.error).toContain('DSN format appears invalid');
    });
  });

  describe('initSentry', () => {
    const originalDev = __DEV__;

    afterEach(() => {
      // Restore original __DEV__ value
      (global as any).__DEV__ = originalDev;
    });

    it('should initialize Sentry successfully when DSN is provided', () => {
      initSentry('https://test@sentry.io/123');

      expect(mockSentry.init).toHaveBeenCalledWith(
        expect.objectContaining({
          dsn: 'https://test@sentry.io/123',
          sendDefaultPii: false,
          enableAutoSessionTracking: true,
          sessionTrackingIntervalMillis: 10000,
          tracesSampleRate: 1,
          sampleRate: 1,
          enableNative: true,
          enableAppHangTracking: true,
          debug: true, // __DEV__ is true in test
          environment: 'development',
          release: '1.0.0',
          dist: '1',
          beforeSend: expect.any(Function),
          beforeBreadcrumb: expect.any(Function),
        })
      );
    });

    it('should warn and skip initialization in development when DSN is missing', () => {
      mockExtra.SENTRY_DSN = '';
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();

      initSentry();

      expect(consoleSpy).toHaveBeenCalledWith(
        '⚠️ Sentry DSN not configured. Error monitoring disabled. ' +
        'Set EXPO_PUBLIC_SENTRY_DSN in your environment variables. ' +
        'See docs/setup/ENVIRONMENT_SETUP.md for configuration instructions.'
      );
      expect(mockSentry.init).not.toHaveBeenCalled();

      consoleSpy.mockRestore();
    });

    it('should warn and skip initialization in production when DSN is missing', () => {
      // Mock production environment
      (global as any).__DEV__ = false;
      mockExtra.SENTRY_DSN = '';
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();

      expect(() => initSentry()).not.toThrow();
      expect(consoleSpy).toHaveBeenCalledWith(
        '⚠️ Sentry DSN not configured. Error monitoring disabled. ' +
        'Set EXPO_PUBLIC_SENTRY_DSN in your environment variables. ' +
        'See docs/setup/ENVIRONMENT_SETUP.md for configuration instructions.'
      );

      expect(mockSentry.init).not.toHaveBeenCalled();
      consoleSpy.mockRestore();
    });

    it('should use production environment in Sentry config when not in dev', () => {
      (global as any).__DEV__ = false;

      initSentry('https://test@sentry.io/123');

      expect(mockSentry.init).toHaveBeenCalledWith(
        expect.objectContaining({
          environment: 'production',
          debug: false,
          tracesSampleRate: 1,
          sampleRate: 1,
        })
      );
    });
  });
});
