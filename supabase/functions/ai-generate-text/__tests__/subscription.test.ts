/**
 * Unit tests for subscription validation utilities (text generation)
 */

import { assertEquals } from "jsr:@std/assert";
import { hasRequiredTier, canAccessPremiumFeatures, isUnlimited } from "../../_shared/subscriptions.ts";

Deno.test("hasRequiredTier - returns true for sufficient tier (text generation)", () => {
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

Deno.test("canAccessPremiumFeatures - returns true for premium and unlimited tiers (text)", () => {
  assertEquals(canAccessPremiumFeatures('free'), false);
  assertEquals(canAccessPremiumFeatures('premium'), true);
  assertEquals(canAccessPremiumFeatures('unlimited'), true);
});

Deno.test("isUnlimited - returns true only for unlimited tier (text)", () => {
  assertEquals(isUnlimited('free'), false);
  assertEquals(isUnlimited('premium'), false);
  assertEquals(isUnlimited('unlimited'), true);
});

Deno.test("Text generation subscription logic - tier validation", () => {
  // Test that text generation requires premium tier
  // Free users should be blocked
  assertEquals(hasRequiredTier('free', 'premium'), false);

  // Premium and unlimited users should have access
  assertEquals(hasRequiredTier('premium', 'premium'), true);
  assertEquals(hasRequiredTier('unlimited', 'premium'), true);

  // Only unlimited tier should have unlimited access
  assertEquals(isUnlimited('free'), false);
  assertEquals(isUnlimited('premium'), false);
  assertEquals(isUnlimited('unlimited'), true);
});
