import { useFeatureFlagStore } from '@stores/featureFlagStore';
import { useAuthStore } from '@stores/authStore';
import { FEATURES } from '@constants/config';
import { useMemo } from 'react';
import { usePostHog } from 'posthog-react-native';

/**
 * Hook to access feature flags with support for PostHog remote flags,
 * user entitlements, and local fallbacks.
 * 
 * @param name The name of the feature flag
 * @returns boolean indicating if the feature is enabled
 * 
 * @example
 * const isAnalyticsEnabled = useFeatureFlag('ENABLE_ANALYTICS');
 * const isPro = useFeatureFlag('IS_PRO');
 */
export function useFeatureFlag(name: keyof typeof FEATURES | 'IS_PRO' | string): boolean {
  const getFlag = useFeatureFlagStore((state) => state.getFlag);
  const isPro = useAuthStore((state) => state.isPro);
  const posthog = usePostHog();
  const user = useAuthStore((state) => state.user);

  // Memoize the flag value to prevent unnecessary re-renders
  return useMemo(() => {
    // #region agent log
    if (name === 'DEV_TOOLS') {
      fetch('http://127.0.0.1:7242/ingest/948a9f04-83c4-43db-9c9c-43af6ca6fb87',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'useFeatureFlag.ts:25',message:'DEV_TOOLS flag check',data:{hasPosthog:!!posthog,userId:user?.id,username:user?.username},timestamp:Date.now(),sessionId:'debug-session',runId:'run2',hypothesisId:'F'})}).catch(()=>{});
    }
    // #endregion
    // 1. Handle special entitlement flags
    if (name === 'IS_PRO') {
      return isPro;
    }

    // 2. Check PostHog flags and static fallbacks via store
    const flagValue = getFlag(name, posthog);
    // #region agent log
    if (name === 'DEV_TOOLS') {
      fetch('http://127.0.0.1:7242/ingest/948a9f04-83c4-43db-9c9c-43af6ca6fb87',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'useFeatureFlag.ts:35',message:'DEV_TOOLS flag result',data:{flagValue,username:user?.username},timestamp:Date.now(),sessionId:'debug-session',runId:'run2',hypothesisId:'A'})}).catch(()=>{});
    }
    // #endregion
    return flagValue;
  }, [name, getFlag, posthog, isPro, user?.id, user?.username]);
}
