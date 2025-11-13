import React, { useRef, useState } from 'react';
import { View, FlatList, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { useRouter } from 'expo-router';
import { RecipeCard } from '@components/recipe/RecipeCard';
import { EmptyTrending } from './EmptyTrending';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

interface TrendingRecipesProps {
  recipes: any[];
  onRefresh?: () => Promise<void>;
}

const TrendingRecipeCard: React.FC<{ item: any; onPress: () => void }> = ({ item, onPress }) => {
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

export const TrendingRecipes: React.FC<TrendingRecipesProps> = ({ recipes, onRefresh }) => {
  const { colors } = useTheme();
  const router = useRouter();
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    if (isRefreshing) return;
    
    setIsRefreshing(true);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    // Rotate icon
    Animated.loop(
      Animated.timing(rotateAnim, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
      })
    ).start();

    if (onRefresh) {
      try {
        await onRefresh();
      } catch (error) {
        console.error('Refresh failed:', error);
      }
    }

    setIsRefreshing(false);
    rotateAnim.setValue(0);
  };

  const renderRecipe = ({ item }: { item: any }) => (
    <TrendingRecipeCard
      item={item}
      onPress={() => router.push(`/recipe/${item.id}`)}
    />
  );

  if (recipes.length === 0) return <EmptyTrending />;

  const rotateInterpolate = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <View style={styles.container}>
      {/* Header with Refresh */}
      <View style={styles.header}>
        <Text size="base" weight="bold" style={{ color: colors.text }}>
          Latest from the community
        </Text>
        <TouchableOpacity
          onPress={handleRefresh}
          disabled={isRefreshing}
          style={styles.refreshButton}
        >
          <Animated.View style={{ transform: [{ rotate: rotateInterpolate }] }}>
            <Ionicons name="refresh" size={18} color={colors.textSecondary} />
          </Animated.View>
        </TouchableOpacity>
      </View>

      {/* Trending Cards - Horizontal Scroll with Snapping */}
      <FlatList
        horizontal
        data={recipes}
        renderItem={renderRecipe}
        keyExtractor={(item) => item.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        contentInsetAdjustmentBehavior="never"
        snapToInterval={292} // card width (280) + gap (12)
        decelerationRate="fast"
        snapToAlignment="start"
        scrollEventThrottle={16}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 0,
    paddingHorizontal: -16,
    marginHorizontal: -16,
    marginBottom: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  refreshButton: {
    padding: 8,
    borderRadius: 8,
  },
  listContent: {
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 0,
  },
});
