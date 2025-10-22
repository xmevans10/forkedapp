import React, { useRef } from 'react';
import { View, FlatList, TouchableOpacity, Image, StyleSheet, Animated } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { useRouter } from 'expo-router';
import { motion } from '@constants';
import { EmptyTrending } from './EmptyTrending';

interface TrendingRecipesProps {
  recipes: any[];
}

const RecipeCard: React.FC<{ item: any; colors: any; onPress: () => void }> = ({ item, colors, onPress }) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: motion.scale.cardPress,
      useNativeDriver: true,
      ...motion.spring.press,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      ...motion.spring.press,
    }).start();
  };

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[
          styles.card,
          {
            backgroundColor: colors.cardBackground,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.05,
            shadowRadius: 3,
            elevation: 1,
          },
        ]}
        activeOpacity={1}
        accessibilityRole="button"
        accessibilityLabel={`Trending recipe card, ${item.title}`}
        accessibilityHint="Opens recipe details"
      >
        {item.image_url && (
          <Image source={{ uri: item.image_url }} style={styles.image} />
        )}
        <View style={styles.cardContent}>
          <Text weight="semibold" numberOfLines={2} style={{ color: colors.text }}>
            {item.title}
          </Text>
          <Text size="sm" style={{ color: colors.textSecondary, marginTop: 4 }}>
            by {item.author_display_name || item.author_username}
          </Text>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

export const TrendingRecipes: React.FC<TrendingRecipesProps> = ({ recipes }) => {
  const { colors } = useTheme();
  const router = useRouter();

  const renderRecipe = ({ item }: { item: any }) => (
    <RecipeCard
      item={item}
      colors={colors}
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
        snapToInterval={176} // card width (160) + gap (16)
        decelerationRate="fast"
        snapToAlignment="start"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 32,
  },
  divider: {
    height: 1,
    width: '100%',
    marginBottom: 24,
  },
  listContent: {
    gap: 16,
  },
  card: {
    width: 160,
    borderRadius: 16,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: 120,
    backgroundColor: '#E0E0E0',
  },
  cardContent: {
    padding: 12,
  },
});
