/**
 * Unit tests for subscription validation utilities
 */

import { assertEquals } from "jsr:@std/assert";
import { hasRequiredTier, canAccessPremiumFeatures, isUnlimited } from "../_shared/subscriptions.ts";

Deno.test("hasRequiredTier - returns true for sufficient tier", () => {
  // Free user cannot access premium
  assertEquals(hasRequiredTier('free', 'premium'), false);

  // Premium user can access premium
  assertEquals(hasRequiredTier('premium', 'premium'), true);

  // Unlimited user can access premium
  assertEquals(hasRequiredTier('unlimited', 'premium'), true);

  // Free user cannot access unlimited
  assertEquals(hasRequiredTier('free', 'unlimited'), false);

  // Premium user cannot access unlimited
  assertEquals(hasRequiredTier('premium', 'unlimited'), false);

  // Unlimited user can access unlimited
  assertEquals(hasRequiredTier('unlimited', 'unlimited'), true);
});

Deno.test("canAccessPremiumFeatures - returns true for premium and unlimited tiers", () => {
  assertEquals(canAccessPremiumFeatures('free'), false);
  assertEquals(canAccessPremiumFeatures('premium'), true);
  assertEquals(canAccessPremiumFeatures('unlimited'), true);
});

Deno.test("isUnlimited - returns true only for unlimited tier", () => {
  assertEquals(isUnlimited('free'), false);
  assertEquals(isUnlimited('premium'), false);
  assertEquals(isUnlimited('unlimited'), true);
});

Deno.test("Subscription validation logic - edge cases", () => {
  // Test tier hierarchy is correct (free < premium < unlimited)
  const tiers = ['free', 'premium', 'unlimited'];

  for (let i = 0; i < tiers.length; i++) {
    for (let j = 0; j < tiers.length; j++) {
      const result = hasRequiredTier(tiers[i], tiers[j]);
      const expected = i >= j; // Higher index = higher tier
      assertEquals(result, expected, `${tiers[i]} should ${expected ? '' : 'not '}have access to ${tiers[j]}`);
    }
  }
});
