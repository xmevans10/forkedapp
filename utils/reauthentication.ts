/**
 * Reauthentication Utilities
 * 
 * Determines when users need to complete 2FA reauthentication
 * for sensitive actions like password changes or account deletion.
 */

import type { User } from '@types';

/**
 * Deployment date when 2FA enforcement was introduced
 * Users created after this date are required to use 2FA for sensitive actions
 * Users created before this date are encouraged but not required
 */
const MFA_ENFORCEMENT_DATE = new Date('2026-01-14T00:00:00Z');

/**
 * Check if a user requires 2FA reauthentication for sensitive actions
 * 
 * @param user - The user object
 * @returns true if the user must complete 2FA, false if optional
 */
export function requiresReauthentication(user: User | null): boolean {
  if (!user) return false;
  
  // Parse user's creation date
  const userCreatedAt = new Date(user.created_at);
  
  // New users (created after enforcement date) must use 2FA
  return userCreatedAt >= MFA_ENFORCEMENT_DATE;
}

/**
 * Check if a user should be encouraged to use 2FA (but not required)
 * 
 * @param user - The user object
 * @returns true if the user should see 2FA encouragement
 */
export function shouldEncourageReauthentication(user: User | null): boolean {
  if (!user) return false;
  
  // Existing users (created before enforcement date) are encouraged
  const userCreatedAt = new Date(user.created_at);
  return userCreatedAt < MFA_ENFORCEMENT_DATE;
}

/**
 * Get a user-friendly message about 2FA requirements
 * 
 * @param user - The user object
 * @returns A message explaining the 2FA requirement
 */
export function getReauthenticationMessage(user: User | null): string {
  if (requiresReauthentication(user)) {
    return 'For your security, you must verify your identity via email before performing this action.';
  }
  
  if (shouldEncourageReauthentication(user)) {
    return 'For enhanced security, we recommend verifying your identity via email before performing this action.';
  }
  
  return 'Verify your identity to continue.';
}
