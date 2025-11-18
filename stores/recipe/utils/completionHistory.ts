import type { CompletionHistoryItem } from '../slices/cookingModeSlice';

interface FilterHistoryOptions {
  logDroppedItems?: boolean;
  context?: string;
}

const hasValue = (value: string | null | undefined): value is string =>
  typeof value === 'string' && value.trim().length > 0;

const isValidTimestamp = (value: number | undefined | null): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;

/**
 * Filters out invalid completion history entries to prevent crashes during stat calculations.
 * Optionally logs when entries are dropped so we can trace corrupted data sources.
 */
export function filterValidCompletionHistoryItems(
  history: CompletionHistoryItem[] | undefined | null,
  options: FilterHistoryOptions = {}
): CompletionHistoryItem[] {
  if (!Array.isArray(history) || history.length === 0) {
    return [];
  }

  const validItems: CompletionHistoryItem[] = [];
  let droppedCount = 0;

  history.forEach(item => {
    if (item && hasValue(item.historyId) && hasValue(item.recipeId) && isValidTimestamp(item.completedAt)) {
      validItems.push(item);
    } else {
      droppedCount += 1;
    }
  });

  if (options.logDroppedItems && droppedCount > 0) {
    const contextSuffix = options.context ? ` (${options.context})` : '';
    console.warn(
      `[CookingHistory] Dropped ${droppedCount} invalid completion history entr${droppedCount === 1 ? 'y' : 'ies'}${contextSuffix}`
    );
  }

  return validItems;
}
