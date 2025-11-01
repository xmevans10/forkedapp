import { useState, useMemo } from 'react';
import { View, ScrollView, RefreshControl } from 'react-native';
import { EmptyState, SearchBar } from '@components/base';
import { RecipeCard } from '@components/recipe';
import { useTheme } from '@contexts';
import { spacing } from '@constants';
import type { Recipe } from '@types';

interface PublishedSectionProps {
  recipes: Recipe[];
  onRecipePress: (recipe: Recipe) => void;
  onRemix: (recipe: Recipe) => void;
  onRefresh?: () => void;
  refreshing?: boolean;
}

export function PublishedSection({
  recipes,
  onRecipePress,
  onRemix,
  onRefresh,
  refreshing = false,
}: PublishedSectionProps) {
  const { colors } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');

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

  if (recipes.length === 0) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: spacing.lg }}>
        <EmptyState
          title="no published recipes yet"
          description="publish your draft recipes to share them"
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {/* Search Bar - Always visible */}
      <View style={{ paddingHorizontal: spacing.lg }}>
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          onClear={() => setSearchQuery('')}
          placeholder="Search published recipes..."
          translucent={true}
          noMargin={true}
        />
      </View>

      {/* Recipe List */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: 8, paddingBottom: 80 }}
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
              <RecipeCard
                recipe={{
                  id: recipe.id,
                  title: recipe.title,
                  description: recipe.description || '',
                  imageUrl: recipe.image_url || undefined,
                  authorName: 'You',
                  author: 'you',
                  authorAvatarUrl: undefined,
                  prepTime: recipe.prep_time || 0,
                  cookTime: recipe.cook_time || 0,
                  timeMinutes: (recipe.prep_time || 0) + (recipe.cook_time || 0),
                  servings: recipe.servings || 4,
                  difficulty: (recipe.difficulty || 'medium') as 'easy' | 'medium' | 'hard',
                  dietaryTags: recipe.dietary_tags || [],
                  style: recipe.style || '',
                  ingredients: recipe.ingredients || [],
                  steps: (recipe.steps || []).map((step: any) =>
                    typeof step === 'string' ? step : step.instruction || step
                  ),
                }}
                onPress={() => onRecipePress(recipe)}
                onRemix={() => onRemix(recipe)}
                variant="default"
              />
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

