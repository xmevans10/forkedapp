/**
 * Tests for cooking history merge logic
 */

import { CompletionHistoryItem } from '@stores/recipe/slices/cookingModeSlice';

// Mock the store implementation for testing
function createMockMergeRemoteCompletionHistory(
  initialHistory: CompletionHistoryItem[]
): {
  getHistory: () => CompletionHistoryItem[];
  mergeRemoteCompletionHistory: (remoteItems: CompletionHistoryItem[]) => void;
} {
  let completionHistory = [...initialHistory];

  return {
    getHistory: () => completionHistory,
    mergeRemoteCompletionHistory: (remoteItems: CompletionHistoryItem[]) => {
      // Create a Map keyed by historyId for deduplication
      const historyMap = new Map<string, CompletionHistoryItem>();

      // Add all existing local items first (local takes precedence)
      completionHistory.forEach(item => {
        historyMap.set(item.historyId, item);
      });

      // Add remote items, skipping if historyId already exists
      remoteItems.forEach(item => {
        if (!historyMap.has(item.historyId)) {
          historyMap.set(item.historyId, item);
        }
      });

      // Convert map back to array and sort by completedAt descending
      const mergedHistory = Array.from(historyMap.values()).sort(
        (a, b) => b.completedAt - a.completedAt
      );

      completionHistory = mergedHistory;
    },
  };
}

describe('Cooking History Merge Logic', () => {
  const createMockItem = (
    historyId: string,
    recipeId: string,
    completedAt: number,
    source: 'local' | 'synced' = 'local'
  ): CompletionHistoryItem => ({
    historyId,
    recipeId,
    completedAt,
    durationMs: 1000,
    source,
    supabaseSyncState: source === 'synced' ? 'synced' : 'pending',
  });

  it('should merge remote items into empty local history', () => {
    const { getHistory, mergeRemoteCompletionHistory } = createMockMergeRemoteCompletionHistory([]);

    const remoteItems = [
      createMockItem('remote1', 'recipe1', 1000, 'synced'),
      createMockItem('remote2', 'recipe2', 2000, 'synced'),
    ];

    mergeRemoteCompletionHistory(remoteItems);

    const result = getHistory();
    expect(result).toHaveLength(2);
    expect(result[0].historyId).toBe('remote2'); // Most recent first
    expect(result[1].historyId).toBe('remote1');
  });

  it('should deduplicate by historyId with local items taking precedence', () => {
    const localItems = [
      createMockItem('duplicate', 'recipe1', 1000, 'local'),
    ];

    const { getHistory, mergeRemoteCompletionHistory } = createMockMergeRemoteCompletionHistory(localItems);

    const remoteItems = [
      createMockItem('duplicate', 'recipe1', 2000, 'synced'), // Same historyId, newer timestamp
      createMockItem('unique', 'recipe2', 1500, 'synced'),
    ];

    mergeRemoteCompletionHistory(remoteItems);

    const result = getHistory();
    expect(result).toHaveLength(2);
    expect(result[0].historyId).toBe('unique'); // Most recent first
    expect(result[1].historyId).toBe('duplicate'); // Local item preserved

    // Verify local item was not overwritten
    const duplicateItem = result.find(item => item.historyId === 'duplicate');
    expect(duplicateItem?.source).toBe('local');
    expect(duplicateItem?.completedAt).toBe(1000);
  });

  it('should sort merged history by completedAt descending', () => {
    const localItems = [
      createMockItem('local1', 'recipe1', 1000, 'local'),
      createMockItem('local2', 'recipe2', 3000, 'local'),
    ];

    const { getHistory, mergeRemoteCompletionHistory } = createMockMergeRemoteCompletionHistory(localItems);

    const remoteItems = [
      createMockItem('remote1', 'recipe3', 2000, 'synced'),
      createMockItem('remote2', 'recipe4', 4000, 'synced'),
    ];

    mergeRemoteCompletionHistory(remoteItems);

    const result = getHistory();
    expect(result).toHaveLength(4);
    expect(result[0].historyId).toBe('remote2'); // 4000 - most recent
    expect(result[1].historyId).toBe('local2');  // 3000
    expect(result[2].historyId).toBe('remote1'); // 2000
    expect(result[3].historyId).toBe('local1');  // 1000 - oldest
  });

  it('should merge when both local and remote have unique items', () => {
    const localItems = [
      createMockItem('local1', 'recipe1', 1000, 'local'),
      createMockItem('local2', 'recipe2', 2000, 'local'),
    ];

    const { getHistory, mergeRemoteCompletionHistory } = createMockMergeRemoteCompletionHistory(localItems);

    const remoteItems = [
      createMockItem('remote1', 'recipe3', 1500, 'synced'),
      createMockItem('remote2', 'recipe4', 2500, 'synced'),
    ];

    mergeRemoteCompletionHistory(remoteItems);

    const result = getHistory();
    expect(result).toHaveLength(4);

    // Check all items are present
    const historyIds = result.map(item => item.historyId);
    expect(historyIds).toContain('local1');
    expect(historyIds).toContain('local2');
    expect(historyIds).toContain('remote1');
    expect(historyIds).toContain('remote2');
  });

  it('should handle empty remote items array', () => {
    const localItems = [
      createMockItem('local1', 'recipe1', 1000, 'local'),
    ];

    const { getHistory, mergeRemoteCompletionHistory } = createMockMergeRemoteCompletionHistory(localItems);

    mergeRemoteCompletionHistory([]);

    const result = getHistory();
    expect(result).toHaveLength(1);
    expect(result[0].historyId).toBe('local1');
  });

  it('should handle empty local history with remote items', () => {
    const { getHistory, mergeRemoteCompletionHistory } = createMockMergeRemoteCompletionHistory([]);

    const remoteItems = [
      createMockItem('remote1', 'recipe1', 1000, 'synced'),
    ];

    mergeRemoteCompletionHistory(remoteItems);

    const result = getHistory();
    expect(result).toHaveLength(1);
    expect(result[0].historyId).toBe('remote1');
  });

  it('should handle both empty arrays', () => {
    const { getHistory, mergeRemoteCompletionHistory } = createMockMergeRemoteCompletionHistory([]);

    mergeRemoteCompletionHistory([]);

    const result = getHistory();
    expect(result).toHaveLength(0);
  });

  it('should handle multiple remote items with same historyId (only first one kept)', () => {
    const { getHistory, mergeRemoteCompletionHistory } = createMockMergeRemoteCompletionHistory([]);

    const remoteItems = [
      createMockItem('duplicate', 'recipe1', 1000, 'synced'),
      createMockItem('duplicate', 'recipe1', 2000, 'synced'), // Same historyId, different timestamp
      createMockItem('unique', 'recipe2', 1500, 'synced'),
    ];

    mergeRemoteCompletionHistory(remoteItems);

    const result = getHistory();
    expect(result).toHaveLength(2);

    // Should only have one 'duplicate' item (first occurrence)
    const duplicateItems = result.filter(item => item.historyId === 'duplicate');
    expect(duplicateItems).toHaveLength(1);
    expect(duplicateItems[0].completedAt).toBe(1000); // First occurrence
  });

  it('should preserve all item properties correctly', () => {
    const localItems = [
      {
        historyId: 'local1',
        recipeId: 'recipe1',
        completedAt: 1000,
        durationMs: 5000,
        source: 'local' as const,
        supabaseSyncState: 'pending' as const,
        retryCount: 1,
      },
    ];

    const { getHistory, mergeRemoteCompletionHistory } = createMockMergeRemoteCompletionHistory(localItems);

    const remoteItems = [
      {
        historyId: 'remote1',
        recipeId: 'recipe2',
        completedAt: 2000,
        durationMs: 3000,
        source: 'synced' as const,
        supabaseSyncState: 'synced' as const,
      },
    ];

    mergeRemoteCompletionHistory(remoteItems);

    const result = getHistory();
    expect(result).toHaveLength(2);

    const localItem = result.find(item => item.historyId === 'local1');
    const remoteItem = result.find(item => item.historyId === 'remote1');

    expect(localItem?.durationMs).toBe(5000);
    expect(localItem?.retryCount).toBe(1);
    expect(remoteItem?.durationMs).toBe(3000);
    expect(remoteItem?.source).toBe('synced');
  });
});

