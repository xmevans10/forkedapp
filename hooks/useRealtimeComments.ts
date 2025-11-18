import { useEffect, useRef } from 'react';
import { supabase } from '@services/supabase';

interface UseRealtimeCommentsProps {
  recipeId?: string;
  onRefresh?: () => Promise<void> | void;
  enabled?: boolean;
}

/**
 * Hook to subscribe to real-time comment changes for a specific recipe
 * Listens for INSERT, DELETE, and UPDATE events to refresh the comment list
 */
export function useRealtimeComments({
  recipeId,
  onRefresh,
  enabled = true
}: UseRealtimeCommentsProps) {
  // Store channel reference for cleanup
  const commentChannelRef = useRef<any>(null);

  useEffect(() => {
    // Only set up subscription if we have a recipeId, onRefresh callback, and enabled is true
    if (!recipeId || !onRefresh || !enabled) {
      return;
    }

    try {
      // Subscribe to comment changes for this recipe
      const commentChannel = supabase
        .channel(`comments:recipe:${recipeId}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'comments',
            filter: `recipe_id=eq.${recipeId}`,
          },
          async () => {
            console.log('[useRealtimeComments] New comment detected, refreshing...');
            // Refresh comments to show the new comment
            await onRefresh();
          }
        )
        .on(
          'postgres_changes',
          {
            event: 'DELETE',
            schema: 'public',
            table: 'comments',
            filter: `recipe_id=eq.${recipeId}`,
          },
          async () => {
            console.log('[useRealtimeComments] Comment deleted, refreshing...');
            // Refresh comments to remove the deleted comment
            await onRefresh();
          }
        )
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'comments',
            filter: `recipe_id=eq.${recipeId}`,
          },
          async () => {
            console.log('[useRealtimeComments] Comment updated, refreshing...');
            // Refresh comments to show the updated comment
            await onRefresh();
          }
        )
        .subscribe();

      commentChannelRef.current = commentChannel;
    } catch (error) {
      console.error('[useRealtimeComments] Error setting up realtime subscriptions:', error);
    }

    // Cleanup subscription on unmount or when dependencies change
    return () => {
      if (commentChannelRef.current) {
        supabase.removeChannel(commentChannelRef.current);
        commentChannelRef.current = null;
      }
    };
  }, [recipeId, onRefresh, enabled]);
}
