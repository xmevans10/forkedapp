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
      jest.isolateModules(() => {
        // Set DSN before requiring the module so it's read at load time
        setMockExtra({ SENTRY_DSN: 'https://example@sentry.io/123' });
        const { initSentry } = require('../sentry');

        // Capture console.log to verify success message
        const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

        // Should not throw when DSN is available
        expect(() => initSentry()).not.toThrow();

        // Should have called Sentry.init with correct config
        expect(mockSentry.init).toHaveBeenCalledWith({
          dsn: 'https://example@sentry.io/123',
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
        });

        // Should log success message
        expect(consoleSpy).toHaveBeenCalledWith('✅ Sentry initialized successfully');

        consoleSpy.mockRestore();
      });
    });

    it('should warn and skip initialization in development when DSN is missing', () => {
      setMockExtra({ SENTRY_DSN: '' });

      jest.isolateModules(() => {
        const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();
        const { initSentry } = require('../sentry');
        initSentry();

        expect(consoleSpy).toHaveBeenCalledWith('⚠️ Sentry DSN not configured. Error monitoring disabled.');
        expect(mockSentry.init).not.toHaveBeenCalled();

        consoleSpy.mockRestore();
      });
    });

    it('should throw error in production when DSN is missing', () => {
      // Mock production environment
      (global as any).__DEV__ = false;
      setMockExtra({ SENTRY_DSN: '' });

      jest.isolateModules(() => {
        const { initSentry } = require('../sentry');

        expect(() => initSentry()).toThrow(
          '❌ SENTRY_DSN is required for production builds. Set EXPO_PUBLIC_SENTRY_DSN in your environment variables. See docs/setup/ENVIRONMENT_SETUP.md for configuration instructions.'
        );

        expect(mockSentry.init).not.toHaveBeenCalled();
      });
    });
  });
});
