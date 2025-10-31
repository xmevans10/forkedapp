import { View } from 'react-native';
import { EmptyState } from '@components/base';
import { RecipeCard } from '@components/recipe';
import type { Recipe } from '@types';

interface PublishedSectionProps {
  recipes: Recipe[];
  onRecipePress: (recipe: Recipe) => void;
  onRemix: (recipe: Recipe) => void;
}

export function PublishedSection({
  recipes,
  onRecipePress,
  onRemix,
}: PublishedSectionProps) {
  if (recipes.length === 0) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 24 }}>
        <EmptyState
          title="no published recipes yet"
          description="publish your draft recipes to share them"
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
      ))}
    </View>
  );
}
