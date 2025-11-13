import { View } from 'react-native';
import { Text, Button, EmptyState } from '@components/base';
import { RecipeCard } from '@components/recipe';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores/authStore';
import type { Recipe } from '@types';

interface DraftsSectionProps {
  recipes: Recipe[];
  onRecipePress: (recipe: Recipe) => void;
  onPublish: (recipe: Recipe) => void;
  onDelete: (recipe: Recipe) => void;
  onRemix: (recipe: Recipe) => void;
}

export function DraftsSection({
  recipes,
  onRecipePress,
  onPublish,
  onDelete,
  onRemix,
}: DraftsSectionProps) {
  const { colors } = useTheme();
  const { user } = useAuthStore();

  if (recipes.length === 0) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 24 }}>
        <EmptyState
          title="no drafts yet"
          description="generate a recipe to get started"
        />
      </View>
    );
  }

  return (
    <View style={{ paddingHorizontal: 24 }}>
      {recipes.map((recipe) => (
        <View key={recipe.id} style={{ marginBottom: 16 }}>
          <RecipeCard
            recipe={{
              id: recipe.id,
              title: recipe.title,
              description: recipe.description || '',
              imageUrl: recipe.image_url || undefined,
              authorName: user?.display_name || user?.username || 'You',
              author: user?.username || 'you',
              authorAvatarUrl: user?.avatar_url,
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
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <View style={{ flex: 1, marginRight: 4 }}>
              <Button
                variant="primary"
                size="sm"
                onPress={() => onPublish(recipe)}
              >
                publish
              </Button>
            </View>
            <View style={{ flex: 1, marginLeft: 4 }}>
              <Button
                variant="secondary"
                size="sm"
                onPress={() => onDelete(recipe)}
              >
                delete
              </Button>
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}
