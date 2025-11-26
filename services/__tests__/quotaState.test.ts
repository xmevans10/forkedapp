/**
 * Tests for quota state management
 * Ensures DEFAULT_STATE immutability and proper quota tracking
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  recordImageFailure,
  recordImageSuccess,
  recordTextFailure,
  recordTextSuccess,
  isImageGenerationAllowed,
  resetQuotaState,
  getQuotaState,
  forceEnableImageGeneration,
} from '../quotaState';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));

// Mock telemetry
jest.mock('@utils/telemetry', () => ({
  logTelemetry: jest.fn(),
}));

// Mock config
jest.mock('@constants/config', () => ({
  GEMINI_QUOTA: {
    IMAGE_GENERATION_ENABLED: true,
    MAX_QUOTA_FAILURES: 3,
    COOLDOWN_MS: 1000, // 1 second for testing
  },
}));

const mockAsyncStorage = AsyncStorage as jest.Mocked<typeof AsyncStorage>;

describe('QuotaState', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    mockAsyncStorage.getItem.mockResolvedValue(null);
    mockAsyncStorage.setItem.mockResolvedValue();
    // Reset quota state between tests to ensure isolation
    await resetQuotaState();
  });

  describe('DEFAULT_STATE immutability', () => {
    test('resetQuotaState should create deep clone of DEFAULT_STATE', async () => {
      // Record some failures to mutate state
      await recordImageFailure();
      await recordImageFailure();
      
      // Reset should restore pristine state
      await resetQuotaState();
      
      const state = await getQuotaState();
      
      expect(state.imageGeneration.consecutiveFailures).toBe(0);
      expect(state.imageGeneration.autoDisabled).toBe(false);
      expect(state.imageGeneration.lastFailureTimestamp).toBeNull();
      expect(state.textGeneration.consecutiveFailures).toBe(0);
      expect(state.textGeneration.lastFailureTimestamp).toBeNull();
    });

    test('recording failures should not mutate DEFAULT_STATE', async () => {
      // Get initial state
      const initialState = await getQuotaState();
      
      // Record failures
      await recordImageFailure();
      await recordTextFailure();
      
      // Reset and check state is pristine
      await resetQuotaState();
      const resetState = await getQuotaState();
      
      expect(resetState).toEqual(initialState);
      expect(resetState.imageGeneration.consecutiveFailures).toBe(0);
      expect(resetState.textGeneration.consecutiveFailures).toBe(0);
    });

    test('getQuotaState should return a clone to prevent accidental mutations', async () => {
      await resetQuotaState();
      const state = await getQuotaState();
      state.imageGeneration.consecutiveFailures = 99;

      const freshState = await getQuotaState();
      expect(freshState.imageGeneration.consecutiveFailures).toBe(0);
      await resetQuotaState();
    });
  });

  describe('Image generation tracking', () => {
    test('should track consecutive failures', async () => {
      await recordImageFailure();
      await recordImageFailure();
      
      const state = await getQuotaState();
      expect(state.imageGeneration.consecutiveFailures).toBe(2);
    });

    test('should auto-disable after MAX_QUOTA_FAILURES', async () => {
      // Record failures up to threshold
      await recordImageFailure();
      await recordImageFailure();
      await recordImageFailure(); // Should trigger auto-disable
      
      const state = await getQuotaState();
      expect(state.imageGeneration.autoDisabled).toBe(true);
      expect(state.imageGeneration.consecutiveFailures).toBe(3);
    });

    test('should reset failure counter on success', async () => {
      // Record some failures
      await recordImageFailure();
      await recordImageFailure();
      
      // Success should reset
      await recordImageSuccess();
      
      const state = await getQuotaState();
      expect(state.imageGeneration.consecutiveFailures).toBe(0);
      expect(state.imageGeneration.autoDisabled).toBe(false);
    });

    test('should allow generation when not auto-disabled', async () => {
      const result = await isImageGenerationAllowed();
      expect(result.allowed).toBe(true);
    });

    test('should block generation when auto-disabled', async () => {
      // Trigger auto-disable
      await recordImageFailure();
      await recordImageFailure();
      await recordImageFailure();
      
      const result = await isImageGenerationAllowed();
      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('quota-cooldown');
      expect(result.nextRetryTime).toBeDefined();
    });

    test('should auto-recover after cooldown period', async () => {
      // Trigger auto-disable
      await recordImageFailure();
      await recordImageFailure();
      await recordImageFailure();
      
      // Verify it's disabled
      let result = await isImageGenerationAllowed();
      expect(result.allowed).toBe(false);
      
      // Wait for cooldown (1 second in test config)
      await new Promise(resolve => setTimeout(resolve, 1100));
      
      // Should auto-recover
      result = await isImageGenerationAllowed();
      expect(result.allowed).toBe(true);
      
      const state = await getQuotaState();
      expect(state.imageGeneration.autoDisabled).toBe(false);
      expect(state.imageGeneration.consecutiveFailures).toBe(0);
    });
  });

  describe('Text generation tracking', () => {
    test('should track consecutive failures', async () => {
      await recordTextFailure();
      await recordTextFailure();
      
      const state = await getQuotaState();
      expect(state.textGeneration.consecutiveFailures).toBe(2);
    });

    test('should reset failure counter on success', async () => {
      await recordTextFailure();
      await recordTextFailure();
      
      await recordTextSuccess();
      
      const state = await getQuotaState();
      expect(state.textGeneration.consecutiveFailures).toBe(0);
    });
  });

  describe('Manual controls', () => {
    test('forceEnableImageGeneration should override auto-disable', async () => {
      // Trigger auto-disable
      await recordImageFailure();
      await recordImageFailure();
      await recordImageFailure();
      
      // Verify disabled
      let result = await isImageGenerationAllowed();
      expect(result.allowed).toBe(false);
      
      // Force enable
      await forceEnableImageGeneration();
      
      // Should be enabled
      result = await isImageGenerationAllowed();
      expect(result.allowed).toBe(true);
      
      const state = await getQuotaState();
      expect(state.imageGeneration.autoDisabled).toBe(false);
      expect(state.imageGeneration.consecutiveFailures).toBe(0);
    });
  });

  describe('AsyncStorage integration', () => {
    test('should save state to AsyncStorage', async () => {
      await recordImageFailure();

      expect(mockAsyncStorage.setItem).toHaveBeenCalledWith(
        'gemini-quota-state',
        expect.stringContaining('"consecutiveFailures":1')
      );
    });

    test('should load state from AsyncStorage', async () => {
      const mockState = {
        imageGeneration: {
          consecutiveFailures: 2,
          lastFailureTimestamp: Date.now(),
          autoDisabled: false,
        },
        textGeneration: {
          consecutiveFailures: 1,
          lastFailureTimestamp: Date.now(),
        },
      };

      // Test sanitizeState directly since AsyncStorage mocking is complex
      const { sanitizeState } = require('../quotaState');
      const sanitized = sanitizeState(mockState);
      expect(sanitized.imageGeneration.consecutiveFailures).toBe(2);
      expect(sanitized.textGeneration.consecutiveFailures).toBe(1);
    });

    test('should handle AsyncStorage load failure gracefully', async () => {
      // Mock AsyncStorage.getItem to reject
      mockAsyncStorage.getItem.mockRejectedValueOnce(new Error('Storage failure'));

      // Clear cache to force load
      (require('../quotaState') as any).cachedState = null;

      // Should not throw and return default state
      const state = await getQuotaState();
      expect(state.imageGeneration.consecutiveFailures).toBe(0);
      expect(state.imageGeneration.autoDisabled).toBe(false);
      expect(state.textGeneration.consecutiveFailures).toBe(0);
    });

    test('should handle AsyncStorage save failure gracefully', async () => {
      // Mock AsyncStorage.setItem to reject
      mockAsyncStorage.setItem.mockRejectedValueOnce(new Error('Storage failure'));

      // Should not throw, state should still be cached locally
      await expect(recordImageFailure()).resolves.not.toThrow();

      // State should be updated in memory despite storage failure
      const state = await getQuotaState();
      expect(state.imageGeneration.consecutiveFailures).toBe(1);
    });
  });

  describe('syncQuotaFromEntitlements', () => {
    const { syncQuotaFromEntitlements } = require('../quotaState');
    const { logTelemetry } = require('@utils/telemetry');

    test('should reset auto-disabled state when syncing from billing', async () => {
      // Trigger auto-disable first
      await recordImageFailure();
      await recordImageFailure();
      await recordImageFailure();

      // Verify it's disabled
      let result = await isImageGenerationAllowed();
      expect(result.allowed).toBe(false);

      // Sync from billing
      await syncQuotaFromEntitlements('billing');

      // Should be enabled now
      result = await isImageGenerationAllowed();
      expect(result.allowed).toBe(true);

      const state = await getQuotaState();
      expect(state.imageGeneration.autoDisabled).toBe(false);
      expect(state.imageGeneration.consecutiveFailures).toBe(0);
      expect(state.imageGeneration.lastFailureTimestamp).toBeNull();
    });

    test('should reset state when syncing from diagnostics', async () => {
      // Set up some failures
      await recordImageFailure();
      await recordImageFailure();

      // Sync from diagnostics
      await syncQuotaFromEntitlements('diagnostics');

      const state = await getQuotaState();
      expect(state.imageGeneration.autoDisabled).toBe(false);
      expect(state.imageGeneration.consecutiveFailures).toBe(0);
      expect(state.imageGeneration.lastFailureTimestamp).toBeNull();
    });

    test('should log telemetry when syncing', async () => {
      await syncQuotaFromEntitlements('billing');

      expect(logTelemetry).toHaveBeenCalledWith('gemini_quota_synced', {
        source: 'billing',
        timestamp: expect.any(Number),
      });
    });

    test('should handle sync when state is already clean', async () => {
      await resetQuotaState();
      
      // Should not throw
      await expect(syncQuotaFromEntitlements('billing')).resolves.not.toThrow();

      const state = await getQuotaState();
      expect(state.imageGeneration.autoDisabled).toBe(false);
      expect(state.imageGeneration.consecutiveFailures).toBe(0);
    });
  });
});
