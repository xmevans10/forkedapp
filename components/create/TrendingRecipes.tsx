import React from 'react';
import { View, FlatList, StyleSheet } from 'react-native';
// Note: Keeping FlatList for horizontal scrolling - FlashList horizontal support needs testing
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { useRouter } from 'expo-router';
import { RecipeCard } from '@components/recipe/RecipeCard';
import { EmptyTrending } from './EmptyTrending';

interface TrendingRecipesProps {
  recipes: any[];
}

const TrendingRecipeCard: React.FC<{ item: any; onPress: () => void }> = ({ item, onPress }) => {
  // Map database fields to RecipeCard expected format
  const mappedRecipe = {
    id: item.id,
    title: item.title || 'Untitled Recipe',
    description: item.description || '',
    imageUrl: item.image_url || undefined,
    authorName: item.author_display_name || item.author_username || 'Unknown',
    author: item.author_username || 'unknown',
    authorAvatarUrl: item.author_avatar_url,
    prepTime: item.prep_time,
    cookTime: item.cook_time,
    servings: item.servings,
    style: item.style,
    dietaryTags: item.dietary_tags || [],
    difficulty: item.difficulty,
    likeCount: item.like_count,
    commentCount: item.comment_count,
    cuisine: item.cuisine,
    mealType: item.meal_type,
    spiceLevel: item.spice_level,
    courseType: item.course_type,
    customTags: item.custom_tags || [],
  };

  return (
    <RecipeCard
      recipe={mappedRecipe}
      variant="trending"
      onPress={onPress}
    />
  );
};

export const TrendingRecipes: React.FC<TrendingRecipesProps> = ({ recipes }) => {
  const { colors } = useTheme();
  const router = useRouter();

  const renderRecipe = ({ item }: { item: any }) => (
    <TrendingRecipeCard
      item={item}
      onPress={() => router.push(`/recipe/${item.id}`)}
    />
  );

  if (recipes.length === 0) return <EmptyTrending />;

  return (
    <View style={styles.container}>
      {/* Divider */}
      <View style={[styles.divider, { backgroundColor: colors.divider }]} />
      
      <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 16, lineHeight: 23.4 }}>
        Trending Recipes 🔥
      </Text>
      <FlatList
        horizontal
        data={recipes}
        renderItem={renderRecipe}
        keyExtractor={(item) => item.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        snapToInterval={296} // card width (280) + gap (16)
        decelerationRate="fast"
        snapToAlignment="start"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
  },
  divider: {
    height: 1,
    width: '100%',
    marginBottom: 24,
  },
  listContent: {
    gap: 16,
    paddingBottom: 60,
  },
});
