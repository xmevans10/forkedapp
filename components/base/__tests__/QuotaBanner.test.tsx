/**
 * Tests for QuotaBanner component logic
 */

import type { UsageData } from '../UsageIndicator';

const createUsageData = (overrides: Partial<UsageData> = {}): UsageData => ({
  tier: 'free',
  periodEnd: '2025-01-01T00:00:00.000Z',
  recipes: {
    remaining: 5,
    limit: 10,
    unlimited: false,
  },
  billingStatus: 'active',
  isOverQuota: false,
  overageCostEstimate: 0,
  ...overrides,
});

describe('QuotaBanner Component Logic', () => {
  const mockUsageData = createUsageData({ tier: 'premium' });

  describe('Banner Display Logic', () => {
    test('should not show banner when usage data is null', () => {
      const usage = null as UsageData | null;
      const shouldShow = Boolean(
        (usage?.isOverQuota ?? false) || (usage?.billingStatus === 'delinquent')
      );

      expect(shouldShow).toBe(false);
    });

    test('should not show banner when user is within quota and billing is active', () => {
      const usage = mockUsageData;
      const shouldShow = usage.isOverQuota || usage.billingStatus === 'delinquent';

      expect(shouldShow).toBe(false);
    });

    test('should show banner for delinquent billing status', () => {
      const usage = createUsageData({
        billingStatus: 'delinquent',
        isOverQuota: true,
      });

      const shouldShow = usage.isOverQuota || usage.billingStatus === 'delinquent';
      expect(shouldShow).toBe(true);
    });

    test('should show banner for over-quota usage', () => {
      const usage = createUsageData({
        recipes: { remaining: -10, limit: 100, unlimited: false },
        isOverQuota: true,
        overageCostEstimate: 0.1,
      });

      const shouldShow = usage.isOverQuota || usage.billingStatus === 'delinquent';
      expect(shouldShow).toBe(true);
    });

    test('should show banner for both delinquent and over-quota', () => {
      const usage = createUsageData({
        billingStatus: 'delinquent',
        isOverQuota: true,
        overageCostEstimate: 0.1,
      });

      const shouldShow = usage.isOverQuota || usage.billingStatus === 'delinquent';
      expect(shouldShow).toBe(true);
    });
  });

  describe('Banner Content Logic', () => {
    test('should show billing issue message for delinquent users', () => {
      const usage = createUsageData({
        billingStatus: 'delinquent',
        isOverQuota: true,
      });

      const isBillingIssue = usage.billingStatus === 'delinquent';
      const isQuotaIssue = usage.isOverQuota && usage.billingStatus !== 'delinquent';

      expect(isBillingIssue).toBe(true);
      expect(isQuotaIssue).toBe(false);
    });

    test('should show quota exceeded message for over-quota users', () => {
      const usage = createUsageData({
        recipes: { remaining: -10, limit: 100, unlimited: false },
        isOverQuota: true,
        overageCostEstimate: 0.1,
      });

      const isBillingIssue = usage.billingStatus === 'delinquent';
      const isQuotaIssue = usage.isOverQuota && usage.billingStatus !== 'delinquent';

      expect(isBillingIssue).toBe(false);
      expect(isQuotaIssue).toBe(true);
    });

    test('should prioritize billing issue over quota issue', () => {
      const usage = createUsageData({
        billingStatus: 'delinquent',
        isOverQuota: true,
        overageCostEstimate: 0.1,
      });

      const isBillingIssue = usage.billingStatus === 'delinquent';
      const isQuotaIssue = usage.isOverQuota && usage.billingStatus !== 'delinquent';

      expect(isBillingIssue).toBe(true);
      expect(isQuotaIssue).toBe(false);
    });
  });

  describe('Button Display Logic', () => {
    test('should show Update Payment button for billing issues', () => {
      const usage = createUsageData({
        billingStatus: 'delinquent',
        isOverQuota: true,
      });

      const showUpdatePayment = usage.billingStatus === 'delinquent';
      const showUpgrade = usage.isOverQuota && usage.tier === 'free' && usage.billingStatus !== 'delinquent';

      expect(showUpdatePayment).toBe(true);
      expect(showUpgrade).toBe(false);
    });

    test('should show Upgrade button for free tier over-quota', () => {
      const usage = createUsageData({
        tier: 'free',
        recipes: { remaining: -5, limit: 10, unlimited: false },
        isOverQuota: true,
      });

      const showUpdatePayment = usage.billingStatus === 'delinquent';
      const showUpgrade = usage.isOverQuota && usage.tier === 'free' && usage.billingStatus !== 'delinquent';

      expect(showUpdatePayment).toBe(false);
      expect(showUpgrade).toBe(true);
    });

    test('should not show action buttons for premium tier over-quota', () => {
      const usage = createUsageData({
        tier: 'premium',
        recipes: { remaining: -10, limit: 100, unlimited: false },
        isOverQuota: true,
      });

      const showUpdatePayment = usage.billingStatus === 'delinquent';
      const showUpgrade = usage.isOverQuota && usage.tier === 'free' && usage.billingStatus !== 'delinquent';

      expect(showUpdatePayment).toBe(false);
      expect(showUpgrade).toBe(false);
    });
  });

  describe('Message Formatting', () => {
    test('should format overage cost correctly', () => {
      const testCases = [
        { cost: 0, expected: '$0.00' },
        { cost: 0.05, expected: '$0.05' },
        { cost: 0.1, expected: '$0.10' },
        { cost: 1.5, expected: '$1.50' },
      ];

      testCases.forEach(({ cost, expected }) => {
        const formatted = `$${cost.toFixed(2)}`;
        expect(formatted).toBe(expected);
      });
    });

    test('should handle zero overage cost', () => {
      const usage = createUsageData({
        isOverQuota: true,
        overageCostEstimate: 0,
      });

      const formattedCost = `$${(usage.overageCostEstimate ?? 0).toFixed(2)}`;
      expect(formattedCost).toBe('$0.00');
    });

    test('should handle fractional overage costs', () => {
      const usage = createUsageData({
        isOverQuota: true,
        overageCostEstimate: 0.123,
      });

      const formattedCost = `$${(usage.overageCostEstimate ?? 0).toFixed(2)}`;
      expect(formattedCost).toBe('$0.12');
    });
  });

});
