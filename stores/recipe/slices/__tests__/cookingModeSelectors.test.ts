/**
 * Tests for cooking mode selectors
 */

import { cookingModeSelectors, cookingHistorySelectors, cookingStatsSelector } from '../../../selectors/cookingModeSelectors';
import type { RecipeStore } from '../../index';

// Mock completion history data for testing
const createMockStore = (completionHistory: any[] = []): Partial<RecipeStore> => ({
  completionHistory,
});

describe('cookingModeSelectors', () => {
  describe('totalCookedRecipes', () => {
    it('returns 0 for empty completion history', () => {
      const state = createMockStore([]);
      expect(cookingModeSelectors.totalCookedRecipes(state as RecipeStore)).toBe(0);
    });

    it('returns correct count for single completion', () => {
      const state = createMockStore([
        {
          historyId: '1',
          recipeId: 'recipe-1',
          completedAt: Date.now(),
          durationMs: 1000,
          source: 'local' as const,
        },
      ]);
      expect(cookingModeSelectors.totalCookedRecipes(state as RecipeStore)).toBe(1);
    });

    it('returns correct count for multiple completions', () => {
      const state = createMockStore([
        {
          historyId: '1',
          recipeId: 'recipe-1',
          completedAt: Date.now(),
          durationMs: 1000,
          source: 'local' as const,
        },
        {
          historyId: '2',
          recipeId: 'recipe-2',
          completedAt: Date.now() + 1000,
          durationMs: 2000,
          source: 'local' as const,
        },
        {
          historyId: '3',
          recipeId: 'recipe-3',
          completedAt: Date.now() + 2000,
          durationMs: 1500,
          source: 'local' as const,
        },
      ]);
      expect(cookingModeSelectors.totalCookedRecipes(state as RecipeStore)).toBe(3);
    });
  });

  describe('currentStreak', () => {
    it('returns 0 for empty completion history', () => {
      const state = createMockStore([]);
      expect(cookingModeSelectors.currentStreak(state as RecipeStore)).toBe(0);
    });

    it('returns 1 for single completion today', () => {
      const today = new Date();
      today.setHours(12, 0, 0, 0); // Midday today
      const todayTimestamp = today.getTime();

      const state = createMockStore([
        {
          historyId: '1',
          recipeId: 'recipe-1',
          completedAt: todayTimestamp,
          durationMs: 1000,
          source: 'local' as const,
        },
      ]);
      expect(cookingModeSelectors.currentStreak(state as RecipeStore)).toBe(1);
    });

    it('returns 0 when last completion was yesterday', () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(12, 0, 0, 0);
      const yesterdayTimestamp = yesterday.getTime();

      const state = createMockStore([
        {
          historyId: '1',
          recipeId: 'recipe-1',
          completedAt: yesterdayTimestamp,
          durationMs: 1000,
          source: 'local' as const,
        },
      ]);
      expect(cookingModeSelectors.currentStreak(state as RecipeStore)).toBe(0);
    });

    it('calculates consecutive days correctly', () => {
      const now = new Date();
      const today = new Date(now);
      today.setHours(12, 0, 0, 0);
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      const twoDaysAgo = new Date(today);
      twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

      const state = createMockStore([
        {
          historyId: '1',
          recipeId: 'recipe-1',
          completedAt: twoDaysAgo.getTime(),
          durationMs: 1000,
          source: 'local' as const,
        },
        {
          historyId: '2',
          recipeId: 'recipe-2',
          completedAt: yesterday.getTime(),
          durationMs: 1000,
          source: 'local' as const,
        },
        {
          historyId: '3',
          recipeId: 'recipe-3',
          completedAt: today.getTime(),
          durationMs: 1000,
          source: 'local' as const,
        },
      ]);
      expect(cookingModeSelectors.currentStreak(state as RecipeStore)).toBe(3);
    });

    it('breaks streak when there is a gap in days', () => {
      const now = new Date();
      const today = new Date(now);
      today.setHours(12, 0, 0, 0);
      const twoDaysAgo = new Date(today);
      twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

      const state = createMockStore([
        {
          historyId: '1',
          recipeId: 'recipe-1',
          completedAt: twoDaysAgo.getTime(),
          durationMs: 1000,
          source: 'local' as const,
        },
        {
          historyId: '2',
          recipeId: 'recipe-2',
          completedAt: today.getTime(),
          durationMs: 1000,
          source: 'local' as const,
        },
      ]);
      expect(cookingModeSelectors.currentStreak(state as RecipeStore)).toBe(1);
    });

    it('counts multiple completions on the same day as one day', () => {
      const now = new Date();
      const today = new Date(now);
      today.setHours(12, 0, 0, 0);
      const todayMorning = new Date(today);
      todayMorning.setHours(9, 0, 0, 0);
      const todayEvening = new Date(today);
      todayEvening.setHours(18, 0, 0, 0);

      const state = createMockStore([
        {
          historyId: '1',
          recipeId: 'recipe-1',
          completedAt: todayMorning.getTime(),
          durationMs: 1000,
          source: 'local' as const,
        },
        {
          historyId: '2',
          recipeId: 'recipe-2',
          completedAt: todayEvening.getTime(),
          durationMs: 1000,
          source: 'local' as const,
        },
      ]);
      expect(cookingModeSelectors.currentStreak(state as RecipeStore)).toBe(1);
    });

    it('ignores invalid timestamps when calculating streaks', () => {
      const today = new Date();
      today.setHours(12, 0, 0, 0);
      const state = createMockStore([
        {
          historyId: 'invalid',
          recipeId: 'recipe-invalid',
          completedAt: Number.NaN,
          durationMs: 1000,
          source: 'local' as const,
        },
        {
          historyId: 'valid',
          recipeId: 'recipe-valid',
          completedAt: today.getTime(),
          durationMs: 1000,
          source: 'local' as const,
        },
      ]);

      expect(cookingModeSelectors.currentStreak(state as RecipeStore)).toBe(1);
    });
  });

  describe('lastCookedAt', () => {
    it('returns null for empty completion history', () => {
      const state = createMockStore([]);
      expect(cookingModeSelectors.lastCookedAt(state as RecipeStore)).toBe(null);
    });

    it('returns the completion timestamp for single completion', () => {
      const timestamp = Date.now();
      const state = createMockStore([
        {
          historyId: '1',
          recipeId: 'recipe-1',
          completedAt: timestamp,
          durationMs: 1000,
          source: 'local' as const,
        },
      ]);
      expect(cookingModeSelectors.lastCookedAt(state as RecipeStore)).toBe(timestamp);
    });

    it('returns the most recent timestamp from multiple completions', () => {
      const oldest = Date.now() - 3000;
      const middle = Date.now() - 2000;
      const newest = Date.now() - 1000;

      const state = createMockStore([
        {
          historyId: '1',
          recipeId: 'recipe-1',
          completedAt: oldest,
          durationMs: 1000,
          source: 'local' as const,
        },
        {
          historyId: '2',
          recipeId: 'recipe-2',
          completedAt: newest,
          durationMs: 1000,
          source: 'local' as const,
        },
        {
          historyId: '3',
          recipeId: 'recipe-3',
          completedAt: middle,
          durationMs: 1000,
          source: 'local' as const,
        },
      ]);
      expect(cookingModeSelectors.lastCookedAt(state as RecipeStore)).toBe(newest);
    });

    it('ignores invalid timestamps when determining the most recent completion', () => {
      const validTimestamp = Date.now();
      const state = createMockStore([
        {
          historyId: 'invalid',
          recipeId: 'recipe-invalid',
          completedAt: Number.NaN,
          durationMs: 1000,
          source: 'local' as const,
        },
        {
          historyId: 'valid',
          recipeId: 'recipe-valid',
          completedAt: validTimestamp,
          durationMs: 1000,
          source: 'local' as const,
        },
      ]);

      expect(cookingModeSelectors.lastCookedAt(state as RecipeStore)).toBe(validTimestamp);
    });
  });
});

describe('cookingStatsSelector', () => {
  it('returns safe defaults when completion history entries are invalid', () => {
    const state = createMockStore([
      {
        historyId: 'invalid',
        recipeId: 'recipe-invalid',
        completedAt: Number.NaN,
        durationMs: 1000,
        source: 'local' as const,
      },
    ]);

    const stats = cookingStatsSelector(state as RecipeStore);
    expect(stats.totalCookedRecipes).toBe(0);
    expect(stats.currentStreak).toBe(0);
    expect(stats.lastCookedAt).toBeNull();
    expect(stats.hasHistory).toBe(false);
  });

  it('only counts valid entries when invalid data is present', () => {
    const timestamp = Date.now();
    const state = createMockStore([
      {
        historyId: 'invalid',
        recipeId: 'recipe-invalid',
        completedAt: Number.NaN,
        durationMs: 1000,
        source: 'local' as const,
      },
      {
        historyId: 'valid',
        recipeId: 'recipe-valid',
        completedAt: timestamp,
        durationMs: 1000,
        source: 'local' as const,
      },
    ]);

    const stats = cookingStatsSelector(state as RecipeStore);
    expect(stats.totalCookedRecipes).toBe(1);
    expect(stats.lastCookedAt).toBe(timestamp);
    expect(stats.hasHistory).toBe(true);
  });
});

describe('cookingHistorySelectors', () => {
  describe('getFilteredHistory', () => {
    const now = Date.now();
    const oneWeekAgo = now - (7 * 24 * 60 * 60 * 1000);
    const oneMonthAgo = now - (30 * 24 * 60 * 60 * 1000);
    const threeMonthsAgo = now - (90 * 24 * 60 * 60 * 1000);

    it('returns all history when days is null', () => {
      const history = [
        { historyId: '1', recipeId: 'r1', completedAt: now, durationMs: 1000, source: 'local' as const },
        { historyId: '2', recipeId: 'r2', completedAt: oneWeekAgo, durationMs: 2000, source: 'local' as const },
      ];
      const state = createMockStore(history);
      const result = cookingHistorySelectors.getFilteredHistory(state as RecipeStore, null);
      expect(result).toEqual(history);
    });

    it('filters history by 7 days', () => {
      const history = [
        { historyId: '1', recipeId: 'r1', completedAt: now, durationMs: 1000, source: 'local' as const },
        { historyId: '2', recipeId: 'r2', completedAt: oneWeekAgo - 1000, durationMs: 2000, source: 'local' as const }, // 8 days ago
        { historyId: '3', recipeId: 'r3', completedAt: oneMonthAgo, durationMs: 3000, source: 'local' as const },
      ];
      const state = createMockStore(history);
      const result = cookingHistorySelectors.getFilteredHistory(state as RecipeStore, 7);
      expect(result).toHaveLength(1);
      expect(result[0].historyId).toBe('1');
    });

    it('filters history by 30 days', () => {
      const history = [
        { historyId: '1', recipeId: 'r1', completedAt: now, durationMs: 1000, source: 'local' as const },
        { historyId: '2', recipeId: 'r2', completedAt: oneWeekAgo, durationMs: 2000, source: 'local' as const },
        { historyId: '3', recipeId: 'r3', completedAt: oneMonthAgo - 1000, durationMs: 3000, source: 'local' as const }, // 31 days ago
      ];
      const state = createMockStore(history);
      const result = cookingHistorySelectors.getFilteredHistory(state as RecipeStore, 30);
      expect(result).toHaveLength(2);
      expect(result.map(h => h.historyId)).toEqual(['1', '2']);
    });

    it('returns empty array when no history matches filter', () => {
      const history = [
        { historyId: '1', recipeId: 'r1', completedAt: threeMonthsAgo, durationMs: 1000, source: 'local' as const },
      ];
      const state = createMockStore(history);
      const result = cookingHistorySelectors.getFilteredHistory(state as RecipeStore, 7);
      expect(result).toHaveLength(0);
    });

    it('excludes invalid entries before applying filters', () => {
      const history = [
        { historyId: '1', recipeId: 'r1', completedAt: Number.NaN, durationMs: 1000, source: 'local' as const },
        { historyId: '2', recipeId: 'r2', completedAt: now, durationMs: 1000, source: 'local' as const },
      ];
      const state = createMockStore(history);
      const result = cookingHistorySelectors.getFilteredHistory(state as RecipeStore, null);
      expect(result).toHaveLength(1);
      expect(result[0].historyId).toBe('2');
    });
  });

  describe('getGroupedHistoryByDay', () => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const twoDaysAgo = new Date(today);
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

    it('returns empty map for empty history', () => {
      const state = createMockStore([]);
      const result = cookingHistorySelectors.getGroupedHistoryByDay(state as RecipeStore, null);
      expect(result.size).toBe(0);
    });

    it('groups single completion by day', () => {
      const history = [
        { historyId: '1', recipeId: 'r1', completedAt: today.getTime(), durationMs: 1000, source: 'local' as const },
      ];
      const state = createMockStore(history);
      const result = cookingHistorySelectors.getGroupedHistoryByDay(state as RecipeStore, null);
      expect(result.size).toBe(1);
      const todayKey = today.toISOString().split('T')[0];
      expect(result.has(todayKey)).toBe(true);
      expect(result.get(todayKey)).toHaveLength(1);
    });

    it('groups multiple completions by day', () => {
      const history = [
        { historyId: '1', recipeId: 'r1', completedAt: today.getTime(), durationMs: 1000, source: 'local' as const },
        { historyId: '2', recipeId: 'r2', completedAt: today.getTime() + 1000, durationMs: 2000, source: 'local' as const },
        { historyId: '3', recipeId: 'r3', completedAt: yesterday.getTime(), durationMs: 3000, source: 'local' as const },
      ];
      const state = createMockStore(history);
      const result = cookingHistorySelectors.getGroupedHistoryByDay(state as RecipeStore, null);
      expect(result.size).toBe(2);

      const todayKey = today.toISOString().split('T')[0];
      const yesterdayKey = yesterday.toISOString().split('T')[0];

      expect(result.has(todayKey)).toBe(true);
      expect(result.has(yesterdayKey)).toBe(true);

      expect(result.get(todayKey)).toHaveLength(2);
      expect(result.get(yesterdayKey)).toHaveLength(1);
    });

    it('sorts groups by date (newest first)', () => {
      const history = [
        { historyId: '1', recipeId: 'r1', completedAt: yesterday.getTime(), durationMs: 1000, source: 'local' as const },
        { historyId: '2', recipeId: 'r2', completedAt: today.getTime(), durationMs: 2000, source: 'local' as const },
        { historyId: '3', recipeId: 'r3', completedAt: twoDaysAgo.getTime(), durationMs: 3000, source: 'local' as const },
      ];
      const state = createMockStore(history);
      const result = cookingHistorySelectors.getGroupedHistoryByDay(state as RecipeStore, null);

      const keys = Array.from(result.keys());
      expect(keys).toHaveLength(3);

      // Should be sorted newest to oldest
      const todayKey = today.toISOString().split('T')[0];
      const yesterdayKey = yesterday.toISOString().split('T')[0];
      const twoDaysAgoKey = twoDaysAgo.toISOString().split('T')[0];

      expect(keys[0]).toBe(todayKey);
      expect(keys[1]).toBe(yesterdayKey);
      expect(keys[2]).toBe(twoDaysAgoKey);
    });

    it('sorts items within each day by completedAt (newest first)', () => {
      const history = [
        { historyId: '1', recipeId: 'r1', completedAt: today.getTime(), durationMs: 1000, source: 'local' as const },
        { historyId: '2', recipeId: 'r2', completedAt: today.getTime() + 2000, durationMs: 2000, source: 'local' as const }, // newest
        { historyId: '3', recipeId: 'r3', completedAt: today.getTime() + 1000, durationMs: 3000, source: 'local' as const }, // middle
      ];
      const state = createMockStore(history);
      const result = cookingHistorySelectors.getGroupedHistoryByDay(state as RecipeStore, null);

      const todayKey = today.toISOString().split('T')[0];
      const todayItems = result.get(todayKey)!;

      expect(todayItems[0].historyId).toBe('2'); // newest
      expect(todayItems[1].historyId).toBe('3'); // middle
      expect(todayItems[2].historyId).toBe('1'); // oldest
    });

    it('applies filtering before grouping', () => {
      const history = [
        { historyId: '1', recipeId: 'r1', completedAt: today.getTime(), durationMs: 1000, source: 'local' as const },
        { historyId: '2', recipeId: 'r2', completedAt: yesterday.getTime(), durationMs: 2000, source: 'local' as const },
        { historyId: '3', recipeId: 'r3', completedAt: twoDaysAgo.getTime(), durationMs: 3000, source: 'local' as const },
      ];
      const state = createMockStore(history);
      const result = cookingHistorySelectors.getGroupedHistoryByDay(state as RecipeStore, 1); // 1 day

      // Should only have today's entries
      expect(result.size).toBe(1);
      const todayKey = today.toISOString().split('T')[0];
      expect(result.has(todayKey)).toBe(true);
      expect(result.get(todayKey)).toHaveLength(1);
    });
  });
});
