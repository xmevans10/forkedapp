import { create } from 'zustand';
import { FEATURES } from '@constants/config';
import { PostHog } from 'posthog-react-native';

export interface FeatureFlag {
  name: string;
  is_enabled: boolean;
}

interface FeatureFlagState {
  // Actions
  getFlag: (name: keyof typeof FEATURES | string, posthog?: PostHog | null) => boolean;
}

/**
 * Helper to get PostHog instance (works outside React context)
 */
function getPostHogInstance(): PostHog | null {
  try {
    // PostHog React Native provides a way to access the instance
    // Try to get it from the singleton instance
    const posthog = PostHog.getInstance?.();
    return posthog || null;
  } catch (error) {
    // PostHog might not be initialized yet
    return null;
  }
}

/**
 * Feature flag store using PostHog for remote flags with static fallback.
 * PostHog automatically loads feature flags, so we don't need manual fetching.
 */
export const useFeatureFlagStore = create<FeatureFlagState>(() => ({
  getFlag: (name: string, posthog?: PostHog | null) => {
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/948a9f04-83c4-43db-9c9c-43af6ca6fb87',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'featureFlagStore.ts:35',message:'getFlag called',data:{name,hasPosthogParam:!!posthog},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    // 1. Check PostHog feature flags first (if PostHog is available)
    const posthogInstance = posthog || getPostHogInstance();
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/948a9f04-83c4-43db-9c9c-43af6ca6fb87',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'featureFlagStore.ts:38',message:'PostHog instance check',data:{name,hasPosthogInstance:!!posthogInstance},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    if (posthogInstance) {
      try {
        // #region agent log
        const posthogDistinctId = (posthogInstance as any).getDistinctId?.() || 'unknown';
        const posthogProps = (posthogInstance as any).getSessionId?.() ? { hasSession: true } : { hasSession: false };
        fetch('http://127.0.0.1:7242/ingest/948a9f04-83c4-43db-9c9c-43af6ca6fb87',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'featureFlagStore.ts:44',message:'PostHog user context',data:{name,distinctId:posthogDistinctId,hasSession:posthogProps.hasSession},timestamp:Date.now(),sessionId:'debug-session',runId:'run2',hypothesisId:'F'})}).catch(()=>{});
        // #endregion
        const posthogValue = posthogInstance.isFeatureEnabled(name);
        // #region agent log
        fetch('http://127.0.0.1:7242/ingest/948a9f04-83c4-43db-9c9c-43af6ca6fb87',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'featureFlagStore.ts:49',message:'PostHog flag value',data:{name,posthogValue,isUndefined:posthogValue===undefined,distinctId:posthogDistinctId},timestamp:Date.now(),sessionId:'debug-session',runId:'run2',hypothesisId:'A'})}).catch(()=>{});
        // #endregion
        if (posthogValue !== undefined) {
          // #region agent log
          fetch('http://127.0.0.1:7242/ingest/948a9f04-83c4-43db-9c9c-43af6ca6fb87',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'featureFlagStore.ts:45',message:'Returning PostHog value',data:{name,posthogValue},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
          // #endregion
          return posthogValue;
        }
      } catch (error) {
        // PostHog might not be initialized yet, fall through to static config
        // Silently fail in production, only warn in dev
        if (__DEV__) {
          console.warn('[FeatureFlagStore] PostHog not available, using fallback', { name, error });
        }
        // #region agent log
        fetch('http://127.0.0.1:7242/ingest/948a9f04-83c4-43db-9c9c-43af6ca6fb87',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'featureFlagStore.ts:50',message:'PostHog error, falling back',data:{name,error:String(error)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
        // #endregion
      }
    }

    // 2. Fallback to static config if available
    if (name in FEATURES) {
      const staticValue = FEATURES[name as keyof typeof FEATURES];
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/948a9f04-83c4-43db-9c9c-43af6ca6fb87',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'featureFlagStore.ts:56',message:'Returning static config value',data:{name,staticValue},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
      // #endregion
      return staticValue;
    }

    // 3. Default to false if unknown
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/948a9f04-83c4-43db-9c9c-43af6ca6fb87',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'featureFlagStore.ts:60',message:'Returning default false',data:{name},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    return false;
  },
}));
