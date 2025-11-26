import { useState, useMemo, useEffect, useCallback } from 'react';
import { View, Alert, RefreshControl, ActivityIndicator } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { EmptyState, SearchBar, Text } from '@components/base';
import { BulkActionsBar } from './BulkActionsBar';
import { SelectableRecipeCard } from './SelectableRecipeCard';
import type { DraftFilters } from './DraftFiltersBar';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores';
import { RecipeAnalytics } from '@utils/analytics';
import { spacing } from '@constants/spacing';
import type { Recipe } from '@types';

interface DraftsSectionEnhancedProps {
  recipes: Recipe[];
  onRecipePress: (recipe: Recipe) => void;
  onPublish: (recipe: Recipe) => void;
  onDelete: (recipe: Recipe) => void;
  onRemix: (recipe: Recipe) => void;
  onBulkDelete: (recipeIds: string[]) => void;
  onBulkPublish: (recipeIds: string[]) => void;
  onRefresh?: () => void;
  refreshing?: boolean;
  onSelectionModeChange?: (isSelectionMode: boolean) => void;
  externalSelectionMode?: boolean;
  // Pagination props
  isLoadingMore?: boolean;
  hasMore?: boolean;
  onLoadMore?: () => void;
}

export function DraftsSectionEnhanced({
  recipes,
  onRecipePress,
  onPublish,
  onDelete,
  onRemix,
  onBulkDelete,
  onBulkPublish,
  onRefresh,
  refreshing = false,
  onSelectionModeChange,
  externalSelectionMode,
  isLoadingMore = false,
  hasMore = false,
  onLoadMore,
}: DraftsSectionEnhancedProps) {
  const { colors } = useTheme();
  const { user } = useAuthStore();

  // State
  const [searchQuery, setSearchQuery] = useState('');
  const [filters] = useState<DraftFilters>({
    searchQuery: '',
    dietaryTags: [],
    difficulty: [],
    style: [],
    sortBy: 'created',
    sortOrder: 'desc',
  });
  const [internalSelectionMode, setInternalSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  
  // Use external selection mode if provided, otherwise use internal
  const selectionMode = externalSelectionMode !== undefined ? externalSelectionMode : internalSelectionMode;
  
  // Update selection mode
  const updateSelectionMode = (newMode: boolean) => {
    if (externalSelectionMode === undefined) {
      setInternalSelectionMode(newMode);
    }
    onSelectionModeChange?.(newMode);
    if (!newMode) {
      setSelectedIds(new Set());
    }
  };

  // Track filter changes
  useEffect(() => {
    const hasFilters = filters.dietaryTags.length > 0 || filters.difficulty.length > 0 || filters.style.length > 0;
    if (hasFilters) {
      RecipeAnalytics.trackDraftsManagement({
        action: 'filter_applied',
        user_id: user?.id,
        timestamp: Date.now(),
        metadata: {
          filters_count: filters.dietaryTags.length + filters.difficulty.length + filters.style.length,
          total_drafts: recipes.length,
          dietary_tags: filters.dietaryTags,
          difficulty: filters.difficulty,
          style: filters.style,
        },
      });
    }
  }, [filters.dietaryTags, filters.difficulty, filters.style]);

  // Track search usage
  useEffect(() => {
    if (searchQuery.trim()) {
      RecipeAnalytics.trackDraftsManagement({
        action: 'search_used',
        user_id: user?.id,
        timestamp: Date.now(),
        metadata: {
          search_query: searchQuery,
          total_drafts: recipes.length,
        },
      });
    }
  }, [searchQuery]);

  // Track sort changes
  useEffect(() => {
    RecipeAnalytics.trackDraftsManagement({
      action: 'sort_changed',
      user_id: user?.id,
      timestamp: Date.now(),
      metadata: {
        sort_by: `${filters.sortBy}_${filters.sortOrder}`,
        total_drafts: recipes.length,
      },
    });
  }, [filters.sortBy, filters.sortOrder]);

  // Filter and sort recipes
  const filteredRecipes = useMemo(() => {
    let filtered = [...recipes];

    // Search filter
    const query = searchQuery.toLowerCase().trim();
    if (query) {
      filtered = filtered.filter(recipe => {
        return (
          recipe.title?.toLowerCase().includes(query) ||
          recipe.description?.toLowerCase().includes(query) ||
          recipe.style?.toLowerCase().includes(query) ||
          recipe.ingredients?.some((ing: any) =>
            ing.name?.toLowerCase().includes(query) || ing.item?.toLowerCase().includes(query)
          )
        );
      });
    }

    // Dietary tags filter
    if (filters.dietaryTags.length > 0) {
      filtered = filtered.filter(recipe =>
        filters.dietaryTags.some(tag => recipe.dietary_tags?.includes(tag))
      );
    }

    // Difficulty filter
    if (filters.difficulty.length > 0) {
      filtered = filtered.filter(recipe =>
        recipe.difficulty && filters.difficulty.includes(recipe.difficulty)
      );
    }

    // Style filter
    if (filters.style.length > 0) {
      filtered = filtered.filter(recipe =>
        recipe.style && filters.style.includes(recipe.style)
      );
    }

    // Sort
    filtered.sort((a, b) => {
      let comparison = 0;
      
      switch (filters.sortBy) {
        case 'created':
          comparison = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          break;
        case 'modified':
          comparison = new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime();
          break;
        case 'title':
          comparison = (a.title || '').localeCompare(b.title || '');
          break;
        case 'difficulty':
          const difficultyOrder: Record<string, number> = { easy: 0, medium: 1, hard: 2 };
          comparison = (difficultyOrder[a.difficulty || 'medium'] || 1) - (difficultyOrder[b.difficulty || 'medium'] || 1);
          break;
        case 'prepTime':
          comparison = (a.prep_time || 0) - (b.prep_time || 0);
          break;
        case 'cookTime':
          comparison = (a.cook_time || 0) - (b.cook_time || 0);
          break;
        default:
          comparison = 0;
      }

      return filters.sortOrder === 'asc' ? comparison : -comparison;
    });

    return filtered;
  }, [recipes, searchQuery, filters]);

  // Selection handlers
  const handleToggleSelect = useCallback((recipeId: string) => {
    setSelectedIds(prev => {
      const newSelected = new Set(prev);
      if (newSelected.has(recipeId)) {
        newSelected.delete(recipeId);
      } else {
        newSelected.add(recipeId);
      }
      return newSelected;
    });
  }, []);

  const handleSelectAll = () => {
    setSelectedIds(new Set(filteredRecipes.map(r => r.id)));
  };

  const handleDeselectAll = () => {
    setSelectedIds(new Set());
  };

  const handleLongPress = useCallback((recipeId: string) => {
    if (!selectionMode) {
      // Enter selection mode and select the pressed card
      updateSelectionMode(true);
      setSelectedIds(new Set([recipeId]));
      
      // Track when selection mode is enabled via long press
      RecipeAnalytics.trackDraftsManagement({
        action: 'selection_mode_enabled',
        user_id: user?.id,
        timestamp: Date.now(),
        metadata: {
          total_drafts: filteredRecipes.length,
          trigger: 'long_press',
        },
      });
    }
  }, [selectionMode, user?.id, filteredRecipes.length]);

  const handleBulkDelete = () => {
    const count = selectedIds.size;
    Alert.alert(
      'delete selected drafts?',
      `delete ${count} draft${count > 1 ? 's' : ''}? this cannot be undone.`,
      [
        { text: 'cancel', style: 'cancel' },
        {
          text: 'delete',
          style: 'destructive',
          onPress: () => {
            // Track bulk delete
            RecipeAnalytics.trackDraftsManagement({
              action: 'bulk_delete',
              user_id: user?.id,
              timestamp: Date.now(),
              metadata: {
                selected_count: count,
                total_drafts: recipes.length,
              },
            });
            
            onBulkDelete(Array.from(selectedIds));
            setSelectedIds(new Set());
            updateSelectionMode(false);
          },
        },
      ]
    );
  };

  const handleBulkPublish = () => {
    const count = selectedIds.size;
    Alert.alert(
      'publish selected drafts?',
      `publish ${count} draft${count > 1 ? 's' : ''} to your feed?`,
      [
        { text: 'cancel', style: 'cancel' },
        {
          text: 'publish',
          onPress: () => {
            // Track bulk publish
            RecipeAnalytics.trackDraftsManagement({
              action: 'bulk_publish',
              user_id: user?.id,
              timestamp: Date.now(),
              metadata: {
                selected_count: count,
                total_drafts: recipes.length,
              },
            });
            
            onBulkPublish(Array.from(selectedIds));
            setSelectedIds(new Set());
            updateSelectionMode(false);
          },
        },
      ]
    );
  };

  const isAllSelected = selectedIds.size === filteredRecipes.length && filteredRecipes.length > 0;

  // Handle end reached for pagination
  const handleEndReached = useCallback(() => {
    // Only load more if we're not searching (search is client-side on loaded data)
    if (!searchQuery.trim() && onLoadMore) {
      onLoadMore();
    }
  }, [searchQuery, onLoadMore]);

  // Render item for FlashList
  const renderItem = useCallback(({ item: recipe }: { item: Recipe }) => (
    <View style={{ marginBottom: spacing.md }}>
      <SelectableRecipeCard
        recipe={recipe}
        isSelected={selectedIds.has(recipe.id)}
        onToggleSelect={handleToggleSelect}
        onLongPress={() => handleLongPress(recipe.id)}
        onRecipePress={onRecipePress}
        onPublish={onPublish}
        onDelete={onDelete}
        onRemix={onRemix}
        selectionMode={selectionMode}
        context="drafts"
      />
    </View>
  ), [selectedIds, selectionMode, handleToggleSelect, handleLongPress, onRecipePress, onPublish, onDelete, onRemix]);

  // Footer component for loading state
  const ListFooterComponent = useCallback(() => {
    if (isLoadingMore) {
      return (
        <View style={{ paddingVertical: 16, alignItems: 'center' }}>
          <ActivityIndicator size="small" color={colors.accentPrimary} />
        </View>
      );
    }
    if (!hasMore && filteredRecipes.length > 0 && !searchQuery.trim()) {
      return (
        <View style={{ paddingVertical: 20, alignItems: 'center' }}>
          <Text size="sm" style={{ color: colors.textSecondary }}>
            that's all your drafts!
          </Text>
        </View>
      );
    }
    return null;
  }, [isLoadingMore, hasMore, filteredRecipes.length, searchQuery, colors]);

  // Empty states
  if (recipes.length === 0) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: spacing.lg }}>
        <EmptyState
          title="no drafts yet"
          description="generate a recipe to get started"
        />
      </View>
    );
  }

  // Empty search results
  if (filteredRecipes.length === 0) {
    return (
      <View style={{ flex: 1 }}>
        {/* Search Bar - Always visible */}
        <View style={{ padding: 12 }}>
          <SearchBar
            value={searchQuery}
            onChangeText={setSearchQuery}
            onClear={() => setSearchQuery('')}
            placeholder="search drafts..."
            noMargin={true}
          />
        </View>
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: spacing.lg }}>
          <EmptyState
            title="no matching drafts"
            description="try adjusting your search or filters"
          />
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {/* Search Bar - Always visible */}
      <View style={{ padding: 12 }}>
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          onClear={() => setSearchQuery('')}
          placeholder="search drafts..."
          noMargin={true}
        />
      </View>

      {/* Recipe List - FlashList for virtualization */}
      <FlashList
        data={filteredRecipes}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingTop: 8, paddingBottom: selectionMode ? 160 : 80 }}
        showsVerticalScrollIndicator={false}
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
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.5}
        ListFooterComponent={ListFooterComponent}
        extraData={{ selectedIds: Array.from(selectedIds), selectionMode }}
      />

      {/* Bulk Actions Bar */}
      {selectionMode && (
        <BulkActionsBar
          selectedCount={selectedIds.size}
          totalCount={filteredRecipes.length}
          onSelectAll={handleSelectAll}
          onDeselectAll={handleDeselectAll}
          onBulkDelete={handleBulkDelete}
          onBulkPublish={handleBulkPublish}
          isAllSelected={isAllSelected}
        />
      )}
    </View>
  );
}
