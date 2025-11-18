import { useState, useMemo, ReactNode } from 'react';
import { View, ScrollView, RefreshControl, Alert } from 'react-native';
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
  onToggleSelectionMode?: () => void;
  header?: ReactNode;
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
  onToggleSelectionMode,
  header,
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
  const handleToggleSelect = (recipeId: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(recipeId)) {
      newSelected.delete(recipeId);
    } else {
      newSelected.add(recipeId);
    }
    setSelectedIds(newSelected);
  };

  const handleSelectAll = () => {
    setSelectedIds(new Set(filteredRecipes.map(r => r.id)));
  };

  const handleDeselectAll = () => {
    setSelectedIds(new Set());
  };

  const handleLongPress = (recipeId: string) => {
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
  };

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

  const handleCancelSelection = () => {
    updateSelectionMode(false);
    setSelectedIds(new Set());
  };

  const isAllSelected = selectedIds.size === filteredRecipes.length && filteredRecipes.length > 0;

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

  return (
    <View style={{ flex: 1 }}>
      {header}
      {/* Search Bar - Always visible */}
      <View style={{ padding: 12 }}>
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          onClear={() => setSearchQuery('')}
          placeholder="search your cooking list..."
          translucent={true}
          noMargin={true}
        />
      </View>

      {/* Recipe List */}
      <ScrollView
        style={{ flex: 1 }}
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
      >
        {filteredRecipes.length === 0 ? (
          <View style={{ paddingVertical: spacing.xl }}>
            <EmptyState
              title="no matching recipes"
              description="try adjusting your search"
            />
          </View>
        ) : (
          filteredRecipes.map((recipe, index) => (
            <View key={recipe.id} style={{ marginBottom: index < filteredRecipes.length - 1 ? spacing.md : 0 }}>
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
              />
            </View>
          ))
        )}
      </ScrollView>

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
