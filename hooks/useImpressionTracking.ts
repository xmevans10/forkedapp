import { useRef, useCallback } from 'react';
import { RecipeAnalytics } from '@utils/analytics';

interface UseImpressionTrackingReturn {
  handleViewableItemsChanged: (viewableItems: any) => void;
  clearViewedItems: () => void;
}

export function useImpressionTracking(
  activeTab: 'following' | 'foryou',
  userId?: string
): UseImpressionTrackingReturn {
  const impressionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const viewedItemsRef = useRef<Set<string>>(new Set());
  const activeTimersRef = useRef<
    Map<string, (interaction?: 'view' | 'scroll_past' | 'open' | 'close') => void>
  >(new Map());

  const handleViewableItemsChanged = useCallback(
    ({ viewableItems, changed }: any) => {
      // Handle dwell time tracking for changed items
      changed.forEach((item: any) => {
        const recipeId = item.item?.id;
        if (!recipeId) return;

        if (item.isViewable) {
          // Item became viewable - start timer
          if (!activeTimersRef.current.has(recipeId)) {
            const stopTimer = RecipeAnalytics.startFeedCardTimer(
              recipeId,
              activeTab,
              item.index || 0
            );
            activeTimersRef.current.set(recipeId, stopTimer);
          }
        } else {
          // Item became not viewable - stop timer
          const stopTimer = activeTimersRef.current.get(recipeId);
          if (stopTimer) {
            stopTimer('scroll_past');
            activeTimersRef.current.delete(recipeId);
          }
        }
      });

      // Handle impression tracking (debounced)
      if (impressionTimeoutRef.current) {
        clearTimeout(impressionTimeoutRef.current);
      }

      impressionTimeoutRef.current = setTimeout(() => {
        const newViewedItems = new Set<string>();

        viewableItems.forEach((item: any) => {
          if (item.isViewable && item.item?.id) {
            newViewedItems.add(item.item.id);

            // Track impression if not already viewed
            if (!viewedItemsRef.current.has(item.item.id)) {
              RecipeAnalytics.trackImpression({
                recipe_id: item.item.id,
                recipe_title: item.item.title,
                tab: activeTab,
                position: item.index || 0,
                user_id: userId,
                timestamp: Date.now(),
              });
            }
          }
        });

        // Update viewed items set
        viewedItemsRef.current = newViewedItems;
      }, 500); // 500ms debounce
    },
    [activeTab, userId]
  );

  const clearViewedItems = useCallback(() => {
    viewedItemsRef.current.clear();
    // Also clear any active timers
    activeTimersRef.current.forEach((stopTimer) => stopTimer('close'));
    activeTimersRef.current.clear();
    RecipeAnalytics.clearImpressionTracking();
  }, []);

  return {
    handleViewableItemsChanged,
    clearViewedItems,
  };
}






