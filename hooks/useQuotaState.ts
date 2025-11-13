/**
 * React Hook for Gemini Quota State
 * Provides live quota status for diagnostics and UI
 */

import { useState, useEffect } from 'react';
import { getQuotaState, isImageGenerationAllowed, getNextRetryTime, type QuotaState } from '@services/quotaState';
import { getUsageStatus, mapEdgeQuotaToUsage } from '@services/userQuota';
import type { UsageData } from '@components/base/UsageIndicator';
import { useAuthStore } from '@stores/authStore';
import { logTelemetry } from '@utils/telemetry';

export interface UseQuotaStateReturn {
  state: QuotaState | null;
  usage: UsageData | null;
  isAllowed: boolean;
  nextRetryTime: number | null;
  loading: boolean;
  refresh: () => Promise<void>;
  updateFromEdgeQuota: (edgeQuota: any) => void;
}

/**
 * Hook to access Gemini quota state
 * @param autoRefresh - Whether to auto-refresh every 30 seconds (default: false)
 */
export function useQuotaState(autoRefresh: boolean = false): UseQuotaStateReturn {
  const [state, setState] = useState<QuotaState | null>(null);
  const [usage, setUsage] = useState<UsageData | null>(null);
  const [isAllowed, setIsAllowed] = useState<boolean>(true);
  const [nextRetryTime, setNextRetryTime] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const refresh = async () => {
    try {
      setLoading(true);

      // Get user from auth store (consistent with other hooks)
      const { user } = useAuthStore.getState();

      if (!user) {
        setLoading(false);
        return;
      }

      // Fetch all quota info in parallel
      const [quotaState, allowedResult, retryTime, usageStatus] = await Promise.all([
        getQuotaState(),
        isImageGenerationAllowed(),
        getNextRetryTime(),
        getUsageStatus(user.id),
      ]);

      setState(quotaState);
      setUsage(usageStatus);
      setIsAllowed(allowedResult.allowed);
      setNextRetryTime(retryTime);

      // Track usage status viewed
      if (usageStatus) {
        logTelemetry('usage_status_viewed', {
          tier: usageStatus.tier,
          recipesRemaining: usageStatus.recipes.remaining,
          recipesLimit: usageStatus.recipes.limit,
          recipesUnlimited: usageStatus.recipes.unlimited,
        });
      }
    } catch (error) {
      console.error('[useQuotaState] Failed to fetch quota state:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateFromEdgeQuota = (edgeQuota: any) => {
    const mappedUsage = mapEdgeQuotaToUsage(edgeQuota);
    if (mappedUsage) {
      setUsage(mappedUsage);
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
    return undefined;
  }, [autoRefresh]);

  return {
    state,
    usage,
    isAllowed,
    nextRetryTime,
    loading,
    refresh,
    updateFromEdgeQuota,
  };
}

