import { useMemo } from 'react';
import { useFeatureFlag } from './useFeatureFlag';
import { useAuthStore } from '@stores/authStore';

/**
 * Hook to check if the current user has dev access.
 * Returns true only if:
 * 1. DEV_TOOLS PostHog feature flag is enabled, AND
 * 2. Current user's username is exactly 'xmevans10'
 * 
 * @returns boolean indicating if dev access is granted
 */
export function useDevAccess(): boolean {
  const devToolsEnabled = useFeatureFlag('DEV_TOOLS');
  const user = useAuthStore((state) => state.user);

  return useMemo(() => {
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/948a9f04-83c4-43db-9c9c-43af6ca6fb87',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'useDevAccess.ts:18',message:'useDevAccess check',data:{devToolsEnabled,hasUser:!!user,username:user?.username},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
    // #endregion
    if (!devToolsEnabled) {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/948a9f04-83c4-43db-9c9c-43af6ca6fb87',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'useDevAccess.ts:20',message:'devToolsEnabled is false',data:{devToolsEnabled},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
      // #endregion
      return false;
    }

    if (!user?.username) {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/948a9f04-83c4-43db-9c9c-43af6ca6fb87',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'useDevAccess.ts:24',message:'No user or username',data:{hasUser:!!user,hasUsername:!!user?.username},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
      // #endregion
      return false;
    }

    const matches = user.username === 'xmevans10';
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/948a9f04-83c4-43db-9c9c-43af6ca6fb87',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'useDevAccess.ts:28',message:'Username match check',data:{username:user.username,matches},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
    // #endregion
    return matches;
  }, [devToolsEnabled, user?.username]);
}
