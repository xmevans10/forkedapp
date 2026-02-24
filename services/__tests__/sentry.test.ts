/**
 * Sentry service tests
 * Verifies Sentry initialization behavior and error handling
 */

// Mock Sentry
jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  setUser: jest.fn(),
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  addBreadcrumb: jest.fn(),
  startSpan: jest.fn(),
}));

import { setMockExtra, resetMockExtra } from '../../__mocks__/expo-constants';

describe('Sentry Service', () => {
  const mockSentry = require('@sentry/react-native');

  beforeEach(() => {
    jest.clearAllMocks();
    jest.resetModules();
    // Reset to default config with no SENTRY_DSN
    resetMockExtra();
    setMockExtra({ SENTRY_DSN: '' });
  });

  describe('validateSentryConfig', () => {
    it('should return invalid when DSN is missing', () => {
      setMockExtra({ SENTRY_DSN: '' });

      jest.isolateModules(() => {
        const { validateSentryConfig } = require('../sentry');
        const result = validateSentryConfig();

        expect(result.valid).toBe(false);
        expect(result.error).toContain('SENTRY_DSN is not configured');
      });
    });

    it('should validate DSN format correctly', () => {
      const { validateSentryConfig } = require('../sentry');

      const result = validateSentryConfig('invalid-dsn-format');

      expect(result.valid).toBe(false);
      expect(result.error).toContain('DSN format appears invalid');
    });

    it('should return valid when DSN is properly configured', () => {
      const { validateSentryConfig } = require('../sentry');

      const result = validateSentryConfig('https://valid-dsn@sentry.io/123');

      expect(result.valid).toBe(true);
    });
  });

  describe('initSentry', () => {
    const originalDev = __DEV__;

    afterEach(() => {
      // Restore original __DEV__ value
      (global as any).__DEV__ = originalDev;
    });

    it('should initialize Sentry successfully when DSN is provided', () => {
      const mockSentry = require('@sentry/react-native');
      const { initSentry, __testSetSentryDSN, __testResetSentryDSN } = require('../sentry');

      // Set DSN using the test helper
      __testSetSentryDSN('https://example@sentry.io/123');

      // Capture console.log to verify success message
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

      // Call initSentry - should not throw when DSN is available
      initSentry();

      // Should have called Sentry.init with correct config
      expect(mockSentry.init).toHaveBeenCalledWith(
        expect.objectContaining({
          dsn: 'https://example@sentry.io/123',
          sendDefaultPii: false,
          enableAutoSessionTracking: true,
          sessionTrackingIntervalMillis: 10000,
          tracesSampleRate: 1,
          sampleRate: 1,
          enableNative: true,
          enableAppHangTracking: true,
          debug: true,
          environment: 'development',
          release: '1.0.0',
          dist: '1',
          beforeSend: expect.any(Function),
          beforeBreadcrumb: expect.any(Function),
        })
      );

      // Should log success message
      expect(consoleSpy).toHaveBeenCalledWith('✅ Sentry initialized successfully');

      consoleSpy.mockRestore();
      __testResetSentryDSN();
    });

    it('should warn and skip initialization in development when DSN is missing', () => {
      setMockExtra({ SENTRY_DSN: '' });

      jest.isolateModules(() => {
        const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();
        const { initSentry } = require('../sentry');
        initSentry();

        expect(consoleSpy).toHaveBeenCalledWith(
          '⚠️ Sentry DSN not configured. Error monitoring disabled. ' +
          'Set EXPO_PUBLIC_SENTRY_DSN in your environment variables. ' +
          'See docs/setup/ENVIRONMENT_SETUP.md for configuration instructions.'
        );
        expect(mockSentry.init).not.toHaveBeenCalled();

        consoleSpy.mockRestore();
      });
    });

    it('should warn and skip initialization in production when DSN is missing', () => {
      // Mock production environment
      (global as any).__DEV__ = false;
      setMockExtra({ SENTRY_DSN: '' });

      jest.isolateModules(() => {
        const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();
        const { initSentry } = require('../sentry');

        // Should not throw, just warn
        expect(() => initSentry()).not.toThrow();

        // Should have warned about missing DSN
        expect(consoleSpy).toHaveBeenCalledWith(
          '⚠️ Sentry DSN not configured. Error monitoring disabled. ' +
          'Set EXPO_PUBLIC_SENTRY_DSN in your environment variables. ' +
          'See docs/setup/ENVIRONMENT_SETUP.md for configuration instructions.'
        );

        expect(mockSentry.init).not.toHaveBeenCalled();

        consoleSpy.mockRestore();
      });
    });
  });
});
