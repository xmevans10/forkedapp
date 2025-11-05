import { useState, useMemo } from 'react';
import { View, ScrollView, RefreshControl, Alert, TouchableOpacity } from 'react-native';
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
}

export function SavedSection({
  recipes,
  onRecipePress,
  onRemix,
  onUnsave,
  onBulkUnsave,
  onRefresh,
  refreshing = false,
}: SavedSectionProps) {
  const { colors } = useTheme();
  const { user } = useAuthStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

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
      setSelectionMode(true);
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
      'unsave selected recipes?',
      `unsave ${count} recipe${count > 1 ? 's' : ''}? you can save them again later.`,
      [
        { text: 'cancel', style: 'cancel' },
        {
          text: 'unsave',
          style: 'destructive',
          onPress: () => {
            onBulkUnsave(Array.from(selectedIds));
            setSelectedIds(new Set());
            setSelectionMode(false);
          },
        },
      ]
    );
  };

  const handleCancelSelection = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  };

  const isAllSelected = selectedIds.size === filteredRecipes.length && filteredRecipes.length > 0;

  if (recipes.length === 0) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: spacing.lg }}>
        <EmptyState
          title="no saved recipes yet"
          description="save recipes from the feed to revisit them later"
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {/* Header with Select/Cancel button */}
      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.sm, alignItems: 'flex-end' }}>
        <TouchableOpacity
          onPress={() => {
            if (selectionMode) {
              setSelectionMode(false);
              setSelectedIds(new Set());
            } else {
              setSelectionMode(true);
              // Track when selection mode is enabled via button
              RecipeAnalytics.trackDraftsManagement({
                action: 'selection_mode_enabled',
                user_id: user?.id,
                timestamp: Date.now(),
                metadata: {
                  total_drafts: filteredRecipes.length,
                  trigger: 'button',
                },
              });
            }
          }}
          style={{ 
            minHeight: 44, 
            minWidth: 44, 
            justifyContent: 'center',
            paddingHorizontal: spacing.md,
          }}
          accessible
          accessibilityRole="button"
          accessibilityLabel={selectionMode ? 'Cancel selection' : 'Select recipes'}
        >
          <Text 
            size="sm" 
            weight="semibold" 
            style={{ color: colors.accentPrimary }}
          >
            {selectionMode ? 'cancel' : 'select'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Search Bar - Always visible */}
      <View style={{ paddingHorizontal: spacing.lg }}>
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          onClear={() => setSearchQuery('')}
                  placeholder="search saved recipes..."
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
                onPublish={() => {}} // No publish action for saved recipes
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
          onBulkPublish={() => {}} // No publish for saved recipes
          isAllSelected={isAllSelected}
        />
      )}
    </View>
  );
}
