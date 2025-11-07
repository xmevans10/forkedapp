import { useRef, useCallback } from 'react';
import { logTelemetry } from '@utils/telemetry';

interface UseImpressionTrackingReturn {
  handleViewableItemsChanged: (viewableItems: any) => void;
  clearViewedItems: () => void;
}

export function useImpressionTracking(
  activeTab: 'following' | 'foryou',
  userId?: string
): UseImpressionTrackingReturn {
  const impressionTimeoutRef = useRef<number | null>(null);
  const viewedItemsRef = useRef<Set<string>>(new Set());

  const handleViewableItemsChanged = useCallback(
    ({ viewableItems }: any) => {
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
              logTelemetry('recipe_impression', {
                recipe_id: item.item.id,
                recipe_title: item.item.title,
                tab: activeTab,
                user_id: userId,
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
  }, []);

  return {
    handleViewableItemsChanged,
    clearViewedItems,
  };
}







