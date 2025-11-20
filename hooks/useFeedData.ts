import { useState, useCallback, useEffect, useRef } from 'react';
import { getRecipeFeed, getFollowingFeed } from '@services/recipes';
import { supabase } from '@services/supabase';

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

  // Store channel reference for cleanup
  const feedChannelRef = useRef<any>(null);
  const followsChannelRef = useRef<any>(null);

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
        // Log error to telemetry/Sentry
        const { logTelemetry } = require('@utils/telemetry');
        logTelemetry('feed_load_error', {
          error: error instanceof Error ? error.message : String(error),
          tab: activeTab,
          user_id: userId
        });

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

  // Set up real-time subscriptions for feed updates
  useEffect(() => {
    try {
      // Subscribe to new public recipes (for both "For You" and "Following" tabs)
      const feedChannel = supabase
        .channel(`feed-recipes:${activeTab}:${userId || 'anonymous'}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'recipes',
            filter: 'is_public=eq.true',
          },
          async () => {
            console.log('[useFeedData] New recipe detected, refreshing feed...');
            // Refresh feed to show new recipes
            await loadFeedData(true);
          }
        )
        .subscribe();

      feedChannelRef.current = feedChannel;

      // For "Following" tab, also listen for changes to follows table
      if (activeTab === 'following' && userId) {
        const followsChannel = supabase
          .channel(`feed-follows:${userId}`)
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'follows',
              filter: `follower_id=eq.${userId}`,
            },
            async () => {
              console.log('[useFeedData] Follows changed, refreshing feed...');
              // Refresh feed when following list changes
              await loadFeedData(true);
            }
          )
          .subscribe();

        followsChannelRef.current = followsChannel;
      }
    } catch (error) {
      console.error('[useFeedData] Error setting up realtime subscriptions:', error);
    }

    // Cleanup subscriptions on unmount or when tab/userId changes
    return () => {
      if (feedChannelRef.current) {
        supabase.removeChannel(feedChannelRef.current);
        feedChannelRef.current = null;
      }
      if (followsChannelRef.current) {
        supabase.removeChannel(followsChannelRef.current);
        followsChannelRef.current = null;
      }
    };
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






