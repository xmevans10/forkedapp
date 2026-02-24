import { useCallback, useEffect, useMemo, useRef } from 'react';
import { View, RefreshControl, PixelRatio, useWindowDimensions } from 'react-native';
import { FlashList, type FlashListProps } from '@shopify/flash-list';
import { Text, EmptyState } from '@components/base';
import { RecipeCard, RecipeCardSkeleton } from '@components/recipe';
import { useTheme } from '@contexts';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { Recipe as RecipeCardRecipe } from '@components/recipe/RecipeCard';
import { Image } from 'expo-image';
import { getImageVariantUrl, logFeedFirstPaint, logFeedScrollJank } from '@utils';

interface FeedRecipe {
  id: string;
  title: string;
  description?: string;
  image_url?: string;
  author_display_name?: string;
  author_username?: string;
  author_avatar_url?: string;
  prep_time?: number;
  cook_time?: number;
  servings?: number;
  style?: string;
  dietary_tags?: string[];
  difficulty?: string;
  remixed_from_id?: string;
  remixed_from_title?: string;
  remixes_count?: number;
  meal_type?: string;
  spice_level?: string;
  course_type?: string;
  custom_tags?: string[];
  [key: string]: any;
}

interface FeedListProps {
  recipes: FeedRecipe[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  activeTab: 'following' | 'foryou';
  onRecipePress: (recipe: RecipeCardRecipe) => void;
  onSave: (recipe: RecipeCardRecipe) => void;
  onLike: (recipe: RecipeCardRecipe) => void;
  onShare: (recipe: RecipeCardRecipe) => void;
  onRemix: (recipe: RecipeCardRecipe) => void;
  onViewableItemsChanged: FlashListProps<FeedRecipe>['onViewableItemsChanged'];
  onEndReached: () => void;
  onRefresh?: () => void;
  refreshing?: boolean;
  isRecipeLiked: (recipeId: string) => boolean;
  isRecipeInCookbook: (recipeId: string) => boolean;
}

export function FeedList({
  recipes,
  isLoading,
  isLoadingMore,
  hasMore,
  activeTab,
  onRecipePress,
  onSave,
  onLike,
  onShare,
  onRemix,
  onViewableItemsChanged,
  onEndReached,
  onRefresh,
  refreshing = false,
  isRecipeLiked,
  isRecipeInCookbook,
}: FeedListProps) {
  const { colors } = useTheme();
  const router = useRouter();
  const { width: windowWidth } = useWindowDimensions();
  const prefetchCacheRef = useRef(new Set<string>());
  const firstPaintStartRef = useRef(Date.now());
  const hasLoggedFirstPaintRef = useRef(false);
  const scrollStatsRef = useRef({
    lastEventTime: 0,
    totalEvents: 0,
    jankEvents: 0,
    maxFrameMs: 0,
  });

  const targetImageSize = useMemo(() => {
    const pixelRatio = PixelRatio.get();
    const baseWidth = Math.max(1, windowWidth - 32);
    const pixelWidth = Math.round(baseWidth * pixelRatio);
    return {
      width: pixelWidth,
      height: pixelWidth,
    };
  }, [windowWidth]);

  const prefetchImages = useCallback((urls: Array<string | undefined>) => {
    urls.forEach((url) => {
      if (!url) return;
      if (prefetchCacheRef.current.has(url)) return;
      prefetchCacheRef.current.add(url);
      void Image.prefetch(url);
    });
  }, []);

  const handleViewableItemsChanged = useCallback(
    (info: { viewableItems: Array<{ item: FeedRecipe; isViewable: boolean }>; changed: Array<any> }) => {
      onViewableItemsChanged?.(info as any);
      const urls = info.viewableItems.map((viewable: any) =>
        getImageVariantUrl(viewable.item?.image_url, {
          width: targetImageSize.width,
          height: targetImageSize.height,
          quality: 80,
          resize: 'cover',
        })
      );
      prefetchImages(urls);
    },
    [onViewableItemsChanged, prefetchImages, targetImageSize]
  );

  const resetScrollStats = useCallback(() => {
    scrollStatsRef.current = {
      lastEventTime: 0,
      totalEvents: 0,
      jankEvents: 0,
      maxFrameMs: 0,
    };
  }, []);

  const handleScroll = useCallback(() => {
    const now = Date.now();
    const stats = scrollStatsRef.current;
    if (stats.lastEventTime > 0) {
      const deltaMs = now - stats.lastEventTime;
      stats.totalEvents += 1;
      if (deltaMs > 50) stats.jankEvents += 1;
      if (deltaMs > stats.maxFrameMs) stats.maxFrameMs = deltaMs;
    }
    stats.lastEventTime = now;
  }, []);

  const handleScrollStart = useCallback(() => {
    resetScrollStats();
  }, [resetScrollStats]);

  const handleScrollEnd = useCallback(() => {
    const stats = scrollStatsRef.current;
    if (stats.totalEvents === 0) return;
    logFeedScrollJank(stats.totalEvents, stats.jankEvents, stats.maxFrameMs, { activeTab });
  }, [activeTab]);

  useEffect(() => {
    if (hasLoggedFirstPaintRef.current) return;
    if (recipes.length === 0 || isLoading) return;
    hasLoggedFirstPaintRef.current = true;
    logFeedFirstPaint(Date.now() - firstPaintStartRef.current, recipes.length, { activeTab });
  }, [activeTab, isLoading, recipes.length]);

  // Loading state with skeletons
  if (isLoading && recipes.length === 0) {
    return (
      <View style={{ flex: 1, paddingTop: 8 }}>
        {Array.from({ length: 3 }).map((_, index) => (
          <RecipeCardSkeleton
            key={`skeleton-${index}`}
            variant="default"
          />
        ))}
      </View>
    );
  }

  // Empty states for each tab (only when not loading)
  if (activeTab === 'following' && recipes.length === 0 && !isLoading) {
    return (
      <View style={{ flex: 1, paddingHorizontal: 24 }}>
        <EmptyState
          title="no recipes from folks you follow yet"
          description="follow some creators and their recipes will show up here ✨"
        />
      </View>
    );
  }

  if (activeTab === 'foryou' && recipes.length === 0 && !isLoading) {
    return (
      <View style={{ flex: 1, paddingHorizontal: 24 }}>
        <EmptyState
          icon={() => <Ionicons name="restaurant-outline" size={64} color={colors.textTertiary} />}
          title="no recipes yet"
          description="start creating amazing recipes to share with the community"
          actionLabel="create a recipe"
          onAction={() => router.push('/(tabs)/create')}
        />
      </View>
    );
  }

  const FlashListAny = FlashList as any;

  return (
    <FlashListAny
      data={recipes}
      onViewableItemsChanged={handleViewableItemsChanged as any}
      viewabilityConfig={{
        itemVisiblePercentThreshold: 50,
        minimumViewTime: 500,
      }}
      estimatedItemSize={400}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accentPrimary}
            colors={[colors.accentPrimary]}
          />
        ) : undefined
      }
      renderItem={({ item, index }: { item: FeedRecipe; index: number }) => {
        // Map database fields to RecipeCard expected format
        const rawDifficulty = typeof item.difficulty === 'string' ? item.difficulty.toLowerCase() : undefined;
        const difficulty: RecipeCardRecipe['difficulty'] =
          rawDifficulty === 'easy' || rawDifficulty === 'medium' || rawDifficulty === 'hard'
            ? rawDifficulty
            : undefined;

        const imageUrl = getImageVariantUrl(item.image_url, {
          width: targetImageSize.width,
          height: targetImageSize.height,
          quality: 80,
          resize: 'cover',
        });

        const mappedRecipe: RecipeCardRecipe = {
          id: item.id,
          title: item.title || 'Untitled Recipe',
          description: item.description || '',
          caption: item.caption || undefined,
          imageUrl,
          authorName: item.author_display_name || item.author_username || 'Unknown',
          author: item.author_username || 'unknown',
          authorAvatarUrl: item.author_avatar_url ?? undefined,
          prepTime: item.prep_time,
          cookTime: item.cook_time,
          timeMinutes: (item.prep_time || 0) + (item.cook_time || 0),
          servings: item.servings,
          style: item.style,
          dietaryTags: item.dietary_tags || [],
          difficulty,
          remixedFromId: item.remixed_from_id,
          remixedFromTitle: item.remixed_from_title,
          remixesCount: item.remixes_count,
          mealType: typeof item.meal_type === 'string' ? item.meal_type : undefined,
          spiceLevel: typeof item.spice_level === 'string' ? item.spice_level : undefined,
          courseType: typeof item.course_type === 'string' ? item.course_type : undefined,
          customTags: Array.isArray(item.custom_tags) ? item.custom_tags : [],
        };

        return (
          <RecipeCard
            recipe={mappedRecipe}
            index={index}
            onPress={() => onRecipePress(mappedRecipe)}
            onSave={() => onSave(mappedRecipe)}
            onShare={() => onShare(mappedRecipe)}
            onLike={() => onLike(mappedRecipe)}
            onRemix={() => onRemix(mappedRecipe)}
            isLiked={isRecipeLiked(mappedRecipe.id)}
            isSaved={isRecipeInCookbook(mappedRecipe.id)}
            likeCount={item.likes_count}
          />
        );
      }}
      keyExtractor={(item: FeedRecipe) => item.id}
      contentContainerStyle={{ paddingTop: 8, paddingBottom: 8 }}
      showsVerticalScrollIndicator={false}
      onScroll={handleScroll}
      onScrollBeginDrag={handleScrollStart}
      onScrollEndDrag={handleScrollEnd}
      onMomentumScrollEnd={handleScrollEnd}
      scrollEventThrottle={16}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.5}
      ListFooterComponent={() => {
        if (isLoadingMore) {
          return (
            <View style={{ paddingVertical: 8 }}>
              <RecipeCardSkeleton variant="default" />
            </View>
          );
        }
        if (!hasMore && recipes.length > 0) {
          return (
            <View style={{ paddingVertical: 20, alignItems: 'center' }}>
              <Text size="sm" style={{ color: colors.textSecondary }}>
                you've seen it all! 🎉
              </Text>
            </View>
          );
        }
        return null;
      }}
    />
  );
}
