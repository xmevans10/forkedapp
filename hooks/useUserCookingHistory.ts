import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { fetchRemoteCompletionHistory } from '@services/cookingHistory';
import { getRecipeById } from '@services/recipes/crud';
import type { CompletionHistoryItem } from '@stores/recipe/slices/cookingModeSlice';
import type { FilterOption, GroupedHistorySection, RecipeInfo } from './useCookingHistory';

const REMOTE_PAGE_SIZE = 20;

export function useUserCookingHistory(userId?: string) {
    const [filter, setFilter] = useState<FilterOption>('all');
    const [historyItems, setHistoryItems] = useState<CompletionHistoryItem[]>([]);
    const [recipeInfo, setRecipeInfo] = useState<Map<string, RecipeInfo>>(new Map());
    const [isLoading, setIsLoading] = useState(false);
    const [isLoadingRemote, setIsLoadingRemote] = useState(false);
    const [remoteError, setRemoteError] = useState<string | null>(null);
    const [hasMoreRemote, setHasMoreRemote] = useState(true);
    const remoteOffsetRef = useRef(0);

    const fetchHistory = useCallback(async (reset = false) => {
        if (!userId) return;

        if (isLoadingRemote) return;
        if (!reset && !hasMoreRemote) return;

        setIsLoadingRemote(true);
        setRemoteError(null);

        try {
            const offset = reset ? 0 : remoteOffsetRef.current;
            const newItems = await fetchRemoteCompletionHistory(userId, REMOTE_PAGE_SIZE, offset);

            if (reset) {
                setHistoryItems(newItems);
                remoteOffsetRef.current = newItems.length;
            } else {
                setHistoryItems(prev => [...prev, ...newItems]);
                remoteOffsetRef.current += newItems.length;
            }

            setHasMoreRemote(newItems.length === REMOTE_PAGE_SIZE);
        } catch (error) {
            console.error('Failed to fetch user cooking history:', error);
            setRemoteError(error instanceof Error ? error.message : 'Failed to fetch history');
        } finally {
            setIsLoadingRemote(false);
        }
    }, [userId, isLoadingRemote, hasMoreRemote]);

    useEffect(() => {
        if (userId) {
            fetchHistory(true);
        }
    }, [userId]);

    const loadMore = useCallback(() => {
        fetchHistory(false);
    }, [fetchHistory]);

    // Group history logic (simplified version of selector)
    const groupedHistory = useMemo(() => {
        const days = filter === 'all' ? null : parseInt(filter);
        const now = new Date();
        const cutoffDate = days ? new Date(now.setDate(now.getDate() - days)).getTime() : 0;

        const filtered = historyItems.filter(item => item.completedAt >= cutoffDate);

        const groups = new Map<string, CompletionHistoryItem[]>();

        filtered.forEach(item => {
            const date = new Date(item.completedAt);
            const dateKey = date.toISOString().split('T')[0];

            if (!groups.has(dateKey)) {
                groups.set(dateKey, []);
            }
            groups.get(dateKey)?.push(item);
        });

        return groups;
    }, [historyItems, filter]);

    const groupedHistoryArray = useMemo<GroupedHistorySection[]>(() => {
        return Array.from(groupedHistory.entries())
            .sort((a, b) => b[0].localeCompare(a[0])) // Sort by date descending
            .map(([dateKey, items]) => ({
                dateKey,
                items: items.sort((a, b) => b.completedAt - a.completedAt),
            }));
    }, [groupedHistory]);

    // Fetch recipe info
    const recipeIds = useMemo(() => {
        const ids = new Set<string>();
        historyItems.forEach(item => ids.add(item.recipeId));
        return Array.from(ids);
    }, [historyItems]);

    useEffect(() => {
        const fetchMissingRecipes = async () => {
            const missingIds = recipeIds.filter(id => !recipeInfo.has(id));
            if (missingIds.length === 0) return;

            setIsLoading(true);
            try {
                // Fetch titles
                const results = await Promise.all(
                    missingIds.map(async (id) => {
                        try {
                            const recipe = await getRecipeById(id);
                            return { id, title: recipe?.title || 'Unknown Recipe', isLoading: false };
                        } catch {
                            return { id, title: 'Unknown Recipe', isLoading: false };
                        }
                    })
                );

                // Fetch reviews if needed (optional for other users, but good for completeness)
                // Note: getUserRecipeReviews fetches reviews by the *current* user for these recipes.
                // If we want to show the *profile user's* review, we'd need a different service method.
                // For now, let's skip reviews or assume we don't show them in this list for other users.

                setRecipeInfo(prev => {
                    const next = new Map(prev);
                    results.forEach(info => next.set(info.id, info));
                    return next;
                });
            } finally {
                setIsLoading(false);
            }
        };

        fetchMissingRecipes();
    }, [recipeIds]);

    return {
        groupedHistory,
        groupedHistoryArray,
        recipeInfo,
        isLoading,
        isLoadingRemote,
        filter,
        setFilter,
        hasHistory: historyItems.length > 0,
        hasMoreRemote,
        loadMoreRemoteHistory: loadMore,
        remoteError,
        retryRemoteSync: () => fetchHistory(false),
    };
}
