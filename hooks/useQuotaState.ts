/**
 * React Hook for Gemini Quota State
 * Provides live quota status for diagnostics and UI
 */

import { useState, useEffect } from 'react';
import { getQuotaState, isImageGenerationAllowed, getNextRetryTime, type QuotaState } from '@services/quotaState';

export interface UseQuotaStateReturn {
  state: QuotaState | null;
  isAllowed: boolean;
  nextRetryTime: number | null;
  loading: boolean;
  refresh: () => Promise<void>;
}

/**
 * Hook to access Gemini quota state
 * @param autoRefresh - Whether to auto-refresh every 30 seconds (default: false)
 */
export function useQuotaState(autoRefresh: boolean = false): UseQuotaStateReturn {
  const [state, setState] = useState<QuotaState | null>(null);
  const [isAllowed, setIsAllowed] = useState<boolean>(true);
  const [nextRetryTime, setNextRetryTime] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const refresh = async () => {
    try {
      setLoading(true);
      
      // Fetch all quota info in parallel
      const [quotaState, allowedResult, retryTime] = await Promise.all([
        getQuotaState(),
        isImageGenerationAllowed(),
        getNextRetryTime(),
      ]);

      setState(quotaState);
      setIsAllowed(allowedResult.allowed);
      setNextRetryTime(retryTime);
    } catch (error) {
      console.error('[useQuotaState] Failed to fetch quota state:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();

    if (autoRefresh) {
      const interval = setInterval(() => {
        refresh();
      }, 30000); // Refresh every 30 seconds

      return () => clearInterval(interval);
    }
  }, [autoRefresh]);

  return {
    state,
    isAllowed,
    nextRetryTime,
    loading,
    refresh,
  };
}

