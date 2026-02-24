/**
 * Unit tests for subscription validation utilities
 */

jest.mock(
  'jsr:@supabase/supabase-js@2',
  () => ({
    createClient: jest.fn(() => ({
      from: jest.fn(() => ({
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({ data: null, error: null }),
      })),
    })),
  }),
  { virtual: true }
);

let hasRequiredTier: typeof import('../../_shared/subscriptions.ts').hasRequiredTier;
let canAccessPremiumFeatures: typeof import('../../_shared/subscriptions.ts').canAccessPremiumFeatures;
let isUnlimited: typeof import('../../_shared/subscriptions.ts').isUnlimited;

beforeAll(() => {
  (globalThis as any).Deno = {
    env: {
      get: () => '',
    },
  };

  const subscriptions = require('../../_shared/subscriptions.ts');
  hasRequiredTier = subscriptions.hasRequiredTier;
  canAccessPremiumFeatures = subscriptions.canAccessPremiumFeatures;
  isUnlimited = subscriptions.isUnlimited;
});

afterAll(() => {
  delete (globalThis as any).Deno;
});

test("hasRequiredTier - returns true for sufficient tier", () => {
  // Free user cannot access pro
  expect(hasRequiredTier('free', 'pro')).toBe(false);

  // Pro user can access pro
  expect(hasRequiredTier('pro', 'pro')).toBe(true);
});

test("canAccessPremiumFeatures - returns true for pro tier", () => {
  expect(canAccessPremiumFeatures('free')).toBe(false);
  expect(canAccessPremiumFeatures('pro')).toBe(true);
});

test("isUnlimited - returns true only for pro tier", () => {
  expect(isUnlimited('free')).toBe(false);
  expect(isUnlimited('pro')).toBe(true);
});

test("Subscription validation logic - edge cases", () => {
  // Test tier hierarchy is correct (free < pro)
  const tiers = ['free', 'pro'];

  for (let i = 0; i < tiers.length; i++) {
    for (let j = 0; j < tiers.length; j++) {
      const result = hasRequiredTier(tiers[i], tiers[j]);
      const expected = i >= j; // Higher index = higher tier
      expect(result).toBe(expected);
    }
  }
});
