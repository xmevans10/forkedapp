/**
 * In-app purchase product identifiers
 * These must match your App Store Connect configuration
 */
export const IAP_PRODUCT_IDS = {
  PRO_MONTHLY: 'XPKMJBQNRWTEAFVSLZGYHUIOCD',
} as const;

export type IAPProductId = typeof IAP_PRODUCT_IDS[keyof typeof IAP_PRODUCT_IDS];
