/**
 * Superwall placement identifiers used across the app.
 * Keeping the strings centralized prevents stale or mismatched placement IDs.
 */
export const SUPERWALL_PLACEMENTS = {
  UPGRADE_PRO: 'upgrade_pro',
} as const;

export type SuperwallPlacement = typeof SUPERWALL_PLACEMENTS[keyof typeof SUPERWALL_PLACEMENTS];
