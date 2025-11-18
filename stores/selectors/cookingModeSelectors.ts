/**
 * Cooking Mode Selectors (Memoized)
 * Provides optimized selectors for cooking completion metrics
 * Uses pure functions to avoid unnecessary re-computations
 */

import type { RecipeStore } from '../recipe';
import type { CompletionHistoryItem } from '../recipe/slices/cookingModeSlice';
import { filterValidCompletionHistoryItems } from '../recipe/utils/completionHistory';

const DAY_IN_MS = 24 * 60 * 60 * 1000;
const MAX_STREAK_LOOKBACK_DAYS = 365;

const getValidCompletionHistory = (state: RecipeStore): CompletionHistoryItem[] => {
  return filterValidCompletionHistoryItems(state?.completionHistory ?? []);
};

const getDayKeyFromTimestamp = (timestamp: number): string | null => {
  if (!Number.isFinite(timestamp)) {
    return null;
  }
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  date.setHours(0, 0, 0, 0);
  return date.toISOString().split('T')[0];
};

const calculateCurrentStreakFromHistory = (history: CompletionHistoryItem[]): number => {
  if (history.length === 0) {
    return 0;
  }

  const dayKeys = new Set<string>();
  history.forEach(item => {
    const dayKey = getDayKeyFromTimestamp(item.completedAt);
    if (dayKey) {
      dayKeys.add(dayKey);
    }
  });

  if (dayKeys.size === 0) {
    return 0;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const maxIterations = Math.min(dayKeys.size + 1, MAX_STREAK_LOOKBACK_DAYS);
  let streak = 0;

  for (let i = 0; i < maxIterations; i++) {
    const currentDate = new Date(today);
    currentDate.setDate(today.getDate() - i);
    const currentKey = currentDate.toISOString().split('T')[0];

    if (dayKeys.has(currentKey)) {
      streak += 1;
    } else {
      break;
    }
  }

  return streak;
};

const findLastCookedAtFromHistory = (history: CompletionHistoryItem[]): number | null => {
  if (history.length === 0) {
    return null;
  }

  return history.reduce<number | null>((latest, item) => {
    if (latest === null || item.completedAt > latest) {
      return item.completedAt;
    }
    return latest;
  }, null);
};

const DEFAULT_COOKING_STATS = {
  totalCookedRecipes: 0,
  currentStreak: 0,
  lastCookedAt: null as number | null,
  hasHistory: false,
};

/**
 * Cooking completion state selectors
 */
export const cookingModeSelectors = {
  /**
   * Get total number of cooked recipes from completion history
   */
  totalCookedRecipes: (state: RecipeStore): number => {
    const completionHistory = getValidCompletionHistory(state);
    return completionHistory.length;
  },

  /**
   * Calculate current cooking streak (consecutive days with at least one completion)
   * Counts backwards from today, grouping completions by day
   */
  currentStreak: (state: RecipeStore): number => {
    const completionHistory = getValidCompletionHistory(state);
    return calculateCurrentStreakFromHistory(completionHistory);
  },

  /**
   * Get the most recent completion timestamp, or null if no history
   */
  lastCookedAt: (state: RecipeStore): number | null => {
    const completionHistory = getValidCompletionHistory(state);
    return findLastCookedAtFromHistory(completionHistory);
  },
};

/**
 * Cooking history filtering and grouping selectors
 */
export const cookingHistorySelectors = {
  /**
   * Filter completion history by time range
   * @param state - The recipe store state
   * @param days - Number of days to look back (null for all)
   * @returns Filtered completion history items
   */
  getFilteredHistory: (state: RecipeStore, days: number | null): CompletionHistoryItem[] => {
    const completionHistory = getValidCompletionHistory(state);

    if (days === null) {
      return completionHistory;
    }

    const cutoffTimestamp = Date.now() - (days * DAY_IN_MS);
    return completionHistory.filter(item => item.completedAt >= cutoffTimestamp);
  },

  /**
   * Group filtered completion history by day (YYYY-MM-DD)
   * @param state - The recipe store state
   * @param days - Number of days to filter (null for all)
   * @returns Map of date strings to completion history items, sorted by date (newest first)
   */
  getGroupedHistoryByDay: (state: RecipeStore, days: number | null): Map<string, CompletionHistoryItem[]> => {
    const filteredHistory = cookingHistorySelectors.getFilteredHistory(state, days);

    // Deduplicate by historyId before grouping (keep first occurrence)
    const deduplicatedHistory = Array.from(
      new Map(filteredHistory.map(item => [item.historyId, item])).values()
    );

    // Group by day
    const groups = new Map<string, CompletionHistoryItem[]>();
    deduplicatedHistory.forEach(item => {
      const dayKey = getDayKeyFromTimestamp(item.completedAt);
      if (!dayKey) {
        return;
      }
      if (!groups.has(dayKey)) {
        groups.set(dayKey, []);
      }
      groups.get(dayKey)!.push(item);
    });

    // Sort items within each day by completedAt (newest first)
    groups.forEach(items => {
      items.sort((a, b) => b.completedAt - a.completedAt);
    });

    // Sort groups by date (newest first)
    const sortedGroups = new Map<string, CompletionHistoryItem[]>();
    Array.from(groups.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .forEach(([key, value]) => {
        sortedGroups.set(key, value);
      });

    return sortedGroups;
  },
};

/**
 * Calculate cooking stats from completion history
 */
export function calculateCookingStats(completionHistory: CompletionHistoryItem[]) {
  try {
    return {
      totalCookedRecipes: completionHistory.length,
      currentStreak: calculateCurrentStreakFromHistory(completionHistory),
      lastCookedAt: findLastCookedAtFromHistory(completionHistory),
      hasHistory: completionHistory.length > 0,
    };
  } catch (error) {
    console.error('[CookingStatsSelector] Failed to compute cooking stats', error);
    return DEFAULT_COOKING_STATS;
  }
}

/**
 * Combined selector for all cooking stats (for convenience)
 */
export const cookingStatsSelector = (state: RecipeStore) => {
  const completionHistory = getValidCompletionHistory(state);
  return calculateCookingStats(completionHistory);
};
