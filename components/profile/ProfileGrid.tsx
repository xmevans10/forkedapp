import { View, TouchableOpacity } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Ionicons } from '@expo/vector-icons';
import { Text, Skeleton } from '@components/base';
import { RecipeGridItem } from '@components/recipe';
import { useTheme } from '@contexts';
import type { Recipe } from '@types';

interface ProfileGridProps {
  recipes: Recipe[];
  isLoading: boolean;
  emptyTitle: string;
  emptyDescription: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  onRecipePress: (recipe: Recipe) => void;
  currentRecipes: Recipe[];
}

export function ProfileGrid({
  recipes,
  isLoading,
  emptyTitle,
  emptyDescription,
  emptyActionLabel,
  onEmptyAction,
  onRecipePress,
  currentRecipes,
}: ProfileGridProps) {
  const { colors } = useTheme();
  const displayedRecipes = currentRecipes.length > 0 ? currentRecipes : recipes;

  const renderRecipeItem = ({ item: recipe }: { item: Recipe; index: number }) => {
    const gridRecipe = {
      id: recipe.id,
      title: recipe.title || 'Untitled',
      image_url: recipe.image_url ?? undefined,
      style: recipe.style ?? undefined,
      prep_time: recipe.prep_time ?? undefined,
      cook_time: recipe.cook_time ?? undefined,
      likes_count: (recipe as any).likes_count ?? undefined,
    };

    return (
      <RecipeGridItem
        recipe={gridRecipe}
        onPress={() => onRecipePress(recipe)}
        showOverlay={false}
        size={120}
      />
    );
  };

  const renderLoadingState = () => (
    <View style={{ alignItems: 'center', paddingHorizontal: 20, paddingVertical: 40 }}>
      <Skeleton width={200} height={20} />
      <Skeleton width={150} height={16} />
    </View>
  );

  const renderEmptyState = () => (
    <View style={{ alignItems: 'center', paddingHorizontal: 20, paddingVertical: 40 }}>
      <Ionicons
        name={emptyTitle.includes('liked') ? 'heart-outline' : 'restaurant-outline'}
        size={64}
        color={colors.textSecondary}
      />
      <Text size="lg" weight="semibold" style={{ color: colors.text, textAlign: 'center', marginTop: 16 }}>
        {emptyTitle}
      </Text>
      <Text size="sm" style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 8, marginBottom: 20 }}>
        {emptyDescription}
      </Text>
      {emptyActionLabel && (
        <TouchableOpacity
          onPress={onEmptyAction}
          style={{
            backgroundColor: colors.brandPrimaryDark,
            paddingVertical: 12,
            paddingHorizontal: 24,
            borderRadius: 8,
          }}
        >
          <Text size="sm" weight="bold" style={{ color: colors.background }}>
            {emptyActionLabel}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );

  if (isLoading) {
    return renderLoadingState();
  }

  if (displayedRecipes.length === 0) {
    return renderEmptyState();
  }

  return (
    <FlashList
      data={displayedRecipes}
      numColumns={3}
      renderItem={renderRecipeItem}
      keyExtractor={(item, index) => `recipe-${item.id || index}`}
      ItemSeparatorComponent={null}
      contentContainerStyle={{ paddingBottom: 8, paddingHorizontal: 4 }}
      showsVerticalScrollIndicator={false}
    />
  );
}
