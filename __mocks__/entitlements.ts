/**
 * Mock entitlements service for testing
 * Used by stores/__tests__/authStore.test.ts
 */

export const validateSchemaHealth = jest.fn().mockResolvedValue({
  healthy: true,
  warnings: [],
});






