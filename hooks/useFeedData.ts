import { useState, useCallback, useEffect } from 'react';
import { getRecipeFeed, getFollowingFeed } from '@services/recipes';

type FeedTab = 'following' | 'foryou';

interface UseFeedDataReturn {
  feedRecipes: any[];
  isLoadingFeed: boolean;
  isLoadingMore: boolean;
  hasMoreRecipes: boolean;
  loadFeedData: (refresh?: boolean) => Promise<void>;
  loadMoreRecipes: () => Promise<void>;
}

export function useFeedData(activeTab: FeedTab, userId?: string): UseFeedDataReturn {
  const [feedRecipes, setFeedRecipes] = useState<any[]>([]);
  const [isLoadingFeed, setIsLoadingFeed] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMoreRecipes, setHasMoreRecipes] = useState(true);
  const [currentOffset, setCurrentOffset] = useState(0);

  const RECIPES_PER_PAGE = 20;

  const loadFeedData = useCallback(
    async (refresh = true) => {
      setIsLoadingFeed(true);
      if (refresh) {
        setCurrentOffset(0);
        setHasMoreRecipes(true);
      }

      try {
        if (activeTab === 'foryou') {
          const recipes = await getRecipeFeed(userId, RECIPES_PER_PAGE, 0);
          if (recipes.length > 0) {
            setFeedRecipes(recipes);
            setHasMoreRecipes(recipes.length === RECIPES_PER_PAGE);
          } else {
            setFeedRecipes([]);
            setHasMoreRecipes(false);
          }
        } else {
          if (userId) {
            const recipes = await getFollowingFeed(userId, RECIPES_PER_PAGE, 0);
            setFeedRecipes(recipes);
            setHasMoreRecipes(recipes.length === RECIPES_PER_PAGE);
          } else {
            setFeedRecipes([]);
            setHasMoreRecipes(false);
          }
        }
      } catch (error) {
        console.error('Error loading feed:', error);
        setFeedRecipes([]);
        setHasMoreRecipes(false);
      } finally {
        setIsLoadingFeed(false);
      }
    },
    [activeTab, userId]
  );

  const loadMoreRecipes = useCallback(async () => {
    if (isLoadingMore || !hasMoreRecipes) return;

    setIsLoadingMore(true);
    const nextOffset = currentOffset + RECIPES_PER_PAGE;

    try {
      let moreRecipes: any[] = [];

      if (activeTab === 'foryou') {
        moreRecipes = await getRecipeFeed(userId, RECIPES_PER_PAGE, nextOffset);
      } else if (userId) {
        moreRecipes = await getFollowingFeed(userId, RECIPES_PER_PAGE, nextOffset);
      }

      if (moreRecipes.length > 0) {
        setFeedRecipes((prev) => [...prev, ...moreRecipes]);
        setCurrentOffset(nextOffset);
        setHasMoreRecipes(moreRecipes.length === RECIPES_PER_PAGE);
      } else {
        setHasMoreRecipes(false);
      }
    } catch (error) {
      console.error('Error loading more recipes:', error);
      setHasMoreRecipes(false);
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, hasMoreRecipes, currentOffset, activeTab, userId]);

  // Load feed when tab or user changes
  useEffect(() => {
    loadFeedData();
  }, [activeTab, userId, loadFeedData]);

  return {
    feedRecipes,
    isLoadingFeed,
    isLoadingMore,
    hasMoreRecipes,
    loadFeedData,
    loadMoreRecipes,
  };
}






