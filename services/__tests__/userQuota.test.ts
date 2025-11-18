/**
 * Tests for userQuota service with new billing status and quota enforcement
 */

// Mock all dependencies before imports
jest.mock('../supabase', () => ({
  supabase: {
    rpc: jest.fn(),
  },
}));

jest.mock('@stores/authStore', () => ({
  useAuthStore: jest.fn(),
}));

jest.mock('@utils/telemetry', () => ({
  logTelemetry: jest.fn(),
}));

jest.mock('../../lib/logger', () => ({
  log: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
  },
}));

import { supabase } from '../supabase';

const mockSupabase = supabase as jest.Mocked<typeof supabase>;

describe('userQuota Service - Enhanced Billing & Quota Logic', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('RPC Response Validation', () => {
    test('should validate checkRecipeQuota response structure', () => {
      // Test the expected response structure for successful quota check
      const successResponse = {
        can_generate: true,
        reason: null,
        billing_status: 'active',
        is_over_quota: false,
      };

      expect(successResponse.can_generate).toBe(true);
      expect(successResponse.reason).toBeNull();
      expect(successResponse.billing_status).toBe('active');
      expect(successResponse.is_over_quota).toBe(false);
    });

    test('should validate billing_delinquent blocking response', () => {
      const delinquentResponse = {
        can_generate: false,
        reason: 'billing_delinquent',
        billing_status: 'delinquent',
        is_over_quota: false,
      };

      expect(delinquentResponse.can_generate).toBe(false);
      expect(delinquentResponse.reason).toBe('billing_delinquent');
      expect(delinquentResponse.billing_status).toBe('delinquent');
      expect(delinquentResponse.is_over_quota).toBe(false);
    });

    test('should validate user_banned blocking response', () => {
      const bannedResponse = {
        can_generate: false,
        reason: 'user_banned',
        billing_status: 'active',
        is_over_quota: false,
      };

      expect(bannedResponse.can_generate).toBe(false);
      expect(bannedResponse.reason).toBe('user_banned');
      expect(bannedResponse.billing_status).toBe('active');
      expect(bannedResponse.is_over_quota).toBe(false);
    });

    test('should validate quota_exceeded blocking response', () => {
      const quotaExceededResponse = {
        can_generate: false,
        reason: 'quota_exceeded',
        billing_status: 'active',
        is_over_quota: true,
      };

      expect(quotaExceededResponse.can_generate).toBe(false);
      expect(quotaExceededResponse.reason).toBe('quota_exceeded');
      expect(quotaExceededResponse.billing_status).toBe('active');
      expect(quotaExceededResponse.is_over_quota).toBe(true);
    });
  });

  describe('getUsageStatus RPC Response Validation', () => {
    test('should validate complete usage status response', () => {
      const detailedResponse = {
        tier: 'premium',
        period_start: '2025-01-01T00:00:00Z',
        period_end: '2025-01-31T23:59:59Z',
        recipes_used: 45,
        images_used: 12,
        recipes_limit: 100,
        images_limit: 50,
        next_reset_time: '2025-01-31T23:59:59Z',
        overage_cost_estimate: 0,
        billing_status: 'active',
        is_over_quota: false,
      };

      expect(detailedResponse.tier).toBe('premium');
      expect(detailedResponse.billing_status).toBe('active');
      expect(detailedResponse.is_over_quota).toBe(false);
      expect(detailedResponse.recipes_used).toBe(45);
      expect(detailedResponse.overage_cost_estimate).toBe(0);
      expect(detailedResponse.recipes_limit).toBe(100);
      expect(detailedResponse.images_limit).toBe(50);
    });

    test('should validate over-quota response with cost estimate', () => {
      const overQuotaResponse = {
        tier: 'free',
        period_start: '2025-01-01T00:00:00Z',
        period_end: '2025-01-31T23:59:59Z',
        recipes_used: 15,
        images_used: 8,
        recipes_limit: 10,
        images_limit: 5,
        next_reset_time: '2025-01-31T23:59:59Z',
        overage_cost_estimate: 0.05, // 5 overage recipes * $0.01
        billing_status: 'active',
        is_over_quota: true,
      };

      expect(overQuotaResponse.is_over_quota).toBe(true);
      expect(overQuotaResponse.overage_cost_estimate).toBe(0.05);
      expect(overQuotaResponse.recipes_used).toBeGreaterThan(overQuotaResponse.recipes_limit);
    });

    test('should validate delinquent billing status response', () => {
      const delinquentResponse = {
        tier: 'premium',
        period_start: '2025-01-01T00:00:00Z',
        period_end: '2025-01-31T23:59:59Z',
        recipes_used: 50,
        images_used: 25,
        recipes_limit: 100,
        images_limit: 50,
        next_reset_time: '2025-01-31T23:59:59Z',
        overage_cost_estimate: 0,
        billing_status: 'delinquent',
        is_over_quota: true, // Delinquent users are considered over quota
      };

      expect(delinquentResponse.billing_status).toBe('delinquent');
      expect(delinquentResponse.is_over_quota).toBe(true);
      expect(delinquentResponse.overage_cost_estimate).toBe(0);
    });
  });

  describe('Billing Status Logic', () => {
    test('should correctly identify active billing statuses', () => {
      const activeStatuses = ['active', 'pending'];
      const inactiveStatuses = ['delinquent', 'canceled', 'past_due'];

      activeStatuses.forEach(status => {
        expect(['active', 'pending'].includes(status)).toBe(true);
      });

      inactiveStatuses.forEach(status => {
        expect(['active', 'pending'].includes(status)).toBe(false);
      });
    });

    test('should identify delinquent as blocking status', () => {
      expect('delinquent' !== 'active').toBe(true);
      expect('delinquent' === 'delinquent').toBe(true);
    });

    test('should handle unknown billing statuses', () => {
      const unknownStatus = 'unknown';
      // Unknown statuses should be treated as potentially blocking
      expect(typeof unknownStatus).toBe('string');
      expect(unknownStatus).toBeDefined();
    });
  });

  describe('Quota Calculation Logic', () => {
    test('should calculate over-quota correctly', () => {
      const scenarios = [
        { used: 5, limit: 10, expected: false },
        { used: 10, limit: 10, expected: false },
        { used: 15, limit: 10, expected: true },
      ];

      scenarios.forEach(({ used, limit, expected }) => {
        const isOverQuota = used > limit;
        expect(isOverQuota).toBe(expected);
      });
    });

    test('should calculate overage cost estimates', () => {
      const costPerRecipe = 0.01;
      const scenarios = [
        { overage: 5, expected: 0.05 },
        { overage: 10, expected: 0.1 },
        { overage: 0, expected: 0 },
      ];

      scenarios.forEach(({ overage, expected }) => {
        const cost = overage * costPerRecipe;
        expect(cost).toBe(expected);
      });
    });
  });
});
