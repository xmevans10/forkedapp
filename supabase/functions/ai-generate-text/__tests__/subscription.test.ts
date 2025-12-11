jest.mock('jsr:@supabase/supabase-js@2', () => ({
  createClient: jest.fn(() => ({
    from: jest.fn(() => ({
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({ data: null, error: null }),
    })),
  })),
}), { virtual: true });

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

describe('Text generation subscription utilities', () => {
  describe('hasRequiredTier', () => {
    it('returns correct results for pro requirement', () => {
      expect(hasRequiredTier('free', 'pro')).toBe(false);
      expect(hasRequiredTier('pro', 'pro')).toBe(true);
    });

    it('handles repeated pro requirement as unlimited equivalent', () => {
      expect(hasRequiredTier('free', 'pro')).toBe(false);
      expect(hasRequiredTier('pro', 'pro')).toBe(true);
    });
  });

  describe('canAccessPremiumFeatures', () => {
    it('allows only pro tier', () => {
      expect(canAccessPremiumFeatures('free')).toBe(false);
      expect(canAccessPremiumFeatures('pro')).toBe(true);
    });
  });

  describe('isUnlimited', () => {
    it('returns true only for pro tier', () => {
      expect(isUnlimited('free')).toBe(false);
      expect(isUnlimited('pro')).toBe(true);
    });
  });

  describe('tier validation flow', () => {
    it('enforces premium requirements for text generation', () => {
      expect(hasRequiredTier('free', 'pro')).toBe(false);
      expect(hasRequiredTier('pro', 'pro')).toBe(true);

      expect(isUnlimited('free')).toBe(false);
      expect(isUnlimited('pro')).toBe(true);
    });
  });
});
