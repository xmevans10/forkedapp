import { useState, useMemo, useCallback, ReactNode } from 'react';
import { View, RefreshControl, Alert, ActivityIndicator } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { EmptyState, SearchBar, Text } from '@components/base';
import { SelectableRecipeCard } from './SelectableRecipeCard';
import { BulkActionsBar } from './BulkActionsBar';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores';
import { RecipeAnalytics } from '@utils/analytics';
import { spacing } from '@constants';
import type { Recipe } from '@types';

interface SavedSectionProps {
  recipes: Recipe[];
  onRecipePress: (recipe: Recipe) => void;
  onRemix: (recipe: Recipe) => void;
  onUnsave: (recipe: Recipe) => void;
  onBulkUnsave: (ids: string[]) => void;
  onRefresh?: () => void;
  refreshing?: boolean;
  onSelectionModeChange?: (isSelectionMode: boolean) => void;
  externalSelectionMode?: boolean;
  header?: ReactNode;
  context?: 'saved' | 'cooking'; // Context for action buttons
  // Pagination props
  isLoadingMore?: boolean;
  hasMore?: boolean;
  onLoadMore?: () => void;
}

export function SavedSection({
  recipes,
  onRecipePress,
  onRemix,
  onUnsave,
  onBulkUnsave,
  onRefresh,
  refreshing = false,
  onSelectionModeChange,
  externalSelectionMode,
  header,
  context = 'saved',
  isLoadingMore = false,
  hasMore = false,
  onLoadMore,
}: SavedSectionProps) {
  const { colors } = useTheme();
  const { user } = useAuthStore();
  const [searchQuery, setSearchQuery] = useState('');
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

  // Filter recipes based on search query
  const filteredRecipes = useMemo(() => {
    if (!searchQuery.trim()) {
      return recipes;
    }

    const query = searchQuery.toLowerCase().trim();
    return recipes.filter(recipe => {
      return (
        recipe.title?.toLowerCase().includes(query) ||
        recipe.description?.toLowerCase().includes(query) ||
        recipe.style?.toLowerCase().includes(query) ||
        recipe.ingredients?.some((ing: any) =>
          ing.name?.toLowerCase().includes(query) || ing.item?.toLowerCase().includes(query)
        )
      );
    });
  }, [recipes, searchQuery]);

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

  const handleBulkUnsave = () => {
    const count = selectedIds.size;
    Alert.alert(
      'remove selected recipes?',
      `remove ${count} recipe${count > 1 ? 's' : ''} from your cooking list? you can add them back anytime.`,
      [
        { text: 'cancel', style: 'cancel' },
        {
          text: 'remove',
          style: 'destructive',
          onPress: () => {
            onBulkUnsave(Array.from(selectedIds));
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
        onPublish={() => {}} // No publish action for cooking list
        onDelete={onUnsave}
        onRemix={() => onRemix(recipe)}
        selectionMode={selectionMode}
        context={context}
      />
    </View>
  ), [selectedIds, selectionMode, context, handleToggleSelect, handleLongPress, onRecipePress, onUnsave, onRemix]);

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
            that's all your saved recipes!
          </Text>
        </View>
      );
    }
    return null;
  }, [isLoadingMore, hasMore, filteredRecipes.length, searchQuery, colors]);

  // Header component that includes the passed header and search bar
  const ListHeaderComponent = useCallback(() => (
    <>
      {header}
      <View style={{ padding: 12 }}>
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          onClear={() => setSearchQuery('')}
          placeholder="search your cooking list..."
          noMargin={true}
        />
      </View>
    </>
  ), [header, searchQuery]);

  if (recipes.length === 0) {
    return (
      <View style={{ flex: 1 }}>
        {header}
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: spacing.lg }}>
          <EmptyState
            title="your cooking list is empty"
            description="start cooking or save a recipe to keep it handy"
          />
        </View>
      </View>
    );
  }

  // Empty search results
  if (filteredRecipes.length === 0) {
    return (
      <View style={{ flex: 1 }}>
        {header}
        <View style={{ padding: 12 }}>
          <SearchBar
            value={searchQuery}
            onChangeText={setSearchQuery}
            onClear={() => setSearchQuery('')}
            placeholder="search your cooking list..."
            noMargin={true}
          />
        </View>
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: spacing.lg }}>
          <EmptyState
            title="no matching recipes"
            description="try adjusting your search"
          />
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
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
        ListHeaderComponent={ListHeaderComponent}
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
          onBulkDelete={handleBulkUnsave}
          onBulkPublish={() => {}} // No publish for cooking list
          isAllSelected={isAllSelected}
        />
      )}
    </View>
  );
}
