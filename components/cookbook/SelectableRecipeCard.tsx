import { View, StyleSheet, TouchableOpacity, Text as RNText } from 'react-native';
import Animated, { useAnimatedStyle, withSpring, withTiming } from 'react-native-reanimated';
import { RecipeCard } from '@components/recipe';
import { Checkbox } from '@components/base';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores/authStore';
import { spacing } from '@constants';
import type { Recipe as RecipeCardRecipe } from '@components/recipe/RecipeCard';
import type { Recipe } from '@types';

interface SelectableRecipeCardProps {
  recipe: Recipe;
  isSelected: boolean;
  onToggleSelect: (recipeId: string) => void;
  onLongPress?: () => void;
  onRecipePress: (recipe: Recipe) => void;
  onPublish: (recipe: Recipe) => void;
  onDelete: (recipe: Recipe) => void;
  onRemix: (recipe: Recipe) => void;
  selectionMode: boolean;
  context?: 'drafts' | 'saved' | 'cooking'; // Controls which actions are shown
}

export function SelectableRecipeCard({
  recipe,
  isSelected,
  onToggleSelect,
  onLongPress,
  onRecipePress,
  onPublish,
  onDelete,
  onRemix,
  selectionMode,
  context = 'saved', // Default to saved context
}: SelectableRecipeCardProps) {
  const { colors } = useTheme();
  const { user } = useAuthStore();

  // Convert Recipe to RecipeCard format
  const recipeCardData: RecipeCardRecipe = {
    id: recipe.id,
    title: recipe.title,
    description: recipe.description || '',
    imageUrl: recipe.image_url || undefined,
    authorName: user?.display_name || user?.username || 'You',
    author: user?.username || 'you',
    authorAvatarUrl: user?.avatar_url ?? undefined,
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
  };

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: withSpring(isSelected ? 0.97 : 1) }],
      opacity: withTiming(selectionMode && !isSelected ? 0.6 : 1, { duration: 200 }),
    };
  });

  const handleCardPress = () => {
    if (selectionMode) {
      onToggleSelect(recipe.id);
    } else {
      onRecipePress(recipe);
    }
  };

  return (
    <Animated.View style={[styles.container, animatedStyle]}>
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={handleCardPress}
        onLongPress={onLongPress}
        disabled={false}
        style={[
          styles.cardWrapper,
          isSelected && selectionMode && {
            borderColor: colors.accentPrimary,
            borderWidth: 2.5,
            borderRadius: 16,
          },
          selectionMode && {
            borderWidth: 2,
            borderColor: isSelected ? colors.accentPrimary : colors.border,
            borderRadius: 16,
          },
        ]}
      >
        {/* Selection Checkbox Overlay */}
        {selectionMode && (
          <View style={styles.checkboxOverlay}>
            <View style={[
              styles.checkboxContainer,
              { backgroundColor: isSelected ? colors.accentPrimary : 'rgba(255, 255, 255, 0.95)' },
            ]}>
              <Checkbox
                checked={isSelected}
                onToggle={() => onToggleSelect(recipe.id)}
                size="lg"
              />
            </View>
          </View>
        )}

        {/* Recipe Card */}
        <RecipeCard
          recipe={recipeCardData}
          onPress={handleCardPress}
          onRemix={() => onRemix(recipe)}
          variant="default"
        />
      </TouchableOpacity>

      {/* Action Buttons (only in non-selection mode and drafts context) */}
      {!selectionMode && context === 'drafts' && (
        <View style={styles.actionButtons}>
          <View style={{ flex: 1, marginRight: spacing.xs }}>
            <TouchableOpacity
              onPress={() => onPublish(recipe)}
              style={[styles.button, { backgroundColor: colors.accentPrimary }]}
              activeOpacity={0.7}
            >
              <RNText style={[styles.buttonText, { color: colors.background }]}>publish</RNText>
            </TouchableOpacity>
          </View>
          <View style={{ flex: 1, marginLeft: spacing.xs }}>
            <TouchableOpacity
              onPress={() => onDelete(recipe)}
              style={[styles.button, { backgroundColor: colors.backgroundSecondary, borderWidth: 1, borderColor: colors.border }]}
              activeOpacity={0.7}
            >
              <RNText style={[styles.buttonText, { color: colors.text }]}>delete</RNText>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 0, // Handled by parent View
  },
  cardWrapper: {
    position: 'relative',
    borderRadius: 16,
    overflow: 'hidden',
  },
  checkboxOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    pointerEvents: 'box-none',
  },
  checkboxContainer: {
    margin: spacing.sm + 2,
    padding: spacing.xs,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 5,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  button: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44, // Better touch target
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
