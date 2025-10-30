import React, { useState, useRef, useEffect } from 'react';
import { View, StyleSheet, SafeAreaView, Animated, Dimensions, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores';
import { spacing, fontFamily, fontSize, lineHeight, motion } from '@constants';
import { colors } from '@constants/colors';
import { recipeTokens } from '@constants/recipeTokens';
import { RecipeCard } from '@components/recipe';
import { Button, Text } from '@components/base';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function OnboardingScreen() {
  const router = useRouter();
  const { colors: themeColors } = useTheme();
  const { completeOnboarding } = useAuthStore();
  const [currentPage, setCurrentPage] = useState(0);
  
  // Animated values
  const scrollAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(1)).current;

  const handleOnboardingComplete = async () => {
    try {
      await completeOnboarding();
      router.replace('/(tabs)');
    } catch (error) {
      console.error('Failed to complete onboarding:', error);
      router.replace('/(tabs)');
    }
  };

  const goToNext = () => {
    if (currentPage < 2) {
      setCurrentPage(currentPage + 1);
    } else {
      handleOnboardingComplete();
    }
  };

  const goToPrevious = () => {
    if (currentPage > 0) {
      setCurrentPage(currentPage - 1);
    }
  };

  // Animate page transitions
  useEffect(() => {
    Animated.parallel([
      Animated.timing(scrollAnim, {
        toValue: -currentPage * SCREEN_WIDTH,
        duration: motion.duration.normal,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: motion.duration.quick,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: motion.duration.quick,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [currentPage]);

  // Sample recipe data for showcase
  const sampleRecipe = {
    id: 'sample',
    title: 'Creamy Tuscan Chicken',
    tagline: 'Restaurant-quality Italian in 30 minutes',
    imageUrl: null,
    authorName: 'Chef Maria',
    author: 'chef_maria',
    timeMinutes: 30,
    servings: 4,
    cuisine: 'Italian',
    customTags: ['Quick', 'Comfort Food'],
    difficulty: 2 as const,
  };

  // Page 1: Welcome
  const WelcomePage = () => (
    <View style={styles.page}>
      <View style={styles.heroSectionPage1}>
        <View style={styles.iconContainer}>
          <Ionicons name="restaurant" size={64} color={themeColors.accentPrimary} />
        </View>
      </View>
      
      <View style={styles.contentSectionPage1}>
        <Text size="xxl" weight="bold" style={[styles.title, { color: themeColors.text }]}>
          Welcome to Forked
        </Text>
        <Text size="lg" weight="regular" style={[styles.subtitle, { color: themeColors.textSecondary }]}>
          Your AI-powered kitchen companion for discovering, creating, and sharing amazing recipes.
        </Text>
        <Text size="base" weight="regular" style={[styles.description, { color: themeColors.textSecondary }]}>
          Join a community of food lovers bringing restaurant-quality cooking into their homes.
        </Text>
      </View>
    </View>
  );

  // Page 2: Recipe Card Showcase
  const RecipeShowcasePage = () => (
    <View style={styles.page}>
      <View style={styles.contentSection}>
        <Text size="xxl" weight="bold" style={[styles.title, { color: themeColors.text }]}>
          Discover Amazing Recipes
        </Text>
        <Text size="lg" weight="regular" style={[styles.subtitle, { color: themeColors.textSecondary }]}>
          Browse thousands of recipes, save your favorites, and create your own with AI.
        </Text>
      </View>

      <View style={styles.recipeCardContainer}>
        <RecipeCard
          recipe={sampleRecipe}
          variant="default"
          onPress={() => {}}
          index={0}
        />
      </View>

      <View style={styles.featureList}>
        <FeatureItem
          icon="heart-outline"
          text="Save recipes to your collection"
          color={themeColors.textSecondary}
        />
        <FeatureItem
          icon="chatbubbles-outline"
          text="Share and remix with friends"
          color={themeColors.textSecondary}
        />
        <FeatureItem
          icon="sparkles"
          text="Generate custom recipes with AI"
          color={themeColors.textSecondary}
        />
      </View>
    </View>
  );

  // Page 3: Get Started
  const GetStartedPage = () => (
    <View style={styles.page}>
      <View style={styles.heroSectionPage3}>
        <View style={[styles.iconContainer, styles.lastPageIcon]}>
          <Ionicons name="rocket" size={72} color={themeColors.accentPrimary} />
        </View>
      </View>
      
      <View style={styles.contentSectionPage3}>
        <Text size="xxl" weight="bold" style={[styles.title, { color: themeColors.text }]}>
          Let's Start Cooking!
        </Text>
        <Text size="lg" weight="regular" style={[styles.subtitle, { color: themeColors.textSecondary }]}>
          Everything you need to explore, create, and share amazing culinary experiences.
        </Text>
      </View>

      <View style={styles.ctaContainer}>
        <Button
          size="lg"
          variant="primary"
          fullWidth
          onPress={handleOnboardingComplete}
          accessibilityLabel="Get started"
        >
          Get Started
        </Button>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      {/* Animated content */}
      <Animated.View
        style={[
          styles.scrollView,
          {
            transform: [{ translateX: scrollAnim }],
            opacity: fadeAnim,
          },
        ]}
      >
        <View style={styles.pagesContainer}>
          <WelcomePage />
          <RecipeShowcasePage />
          <GetStartedPage />
        </View>
      </Animated.View>

      {/* Navigation Controls */}
      <View style={styles.navigationContainer}>
        {/* Page Indicators */}
        <View style={styles.indicators}>
          {[0, 1, 2].map((index) => (
            <View
              key={index}
              style={[
                styles.indicator,
                currentPage === index
                  ? [styles.indicatorActive, { backgroundColor: themeColors.accentPrimary }]
                  : { backgroundColor: themeColors.border },
              ]}
            />
          ))}
        </View>

        {/* Navigation Buttons */}
        <View style={styles.buttonContainer}>
          {currentPage > 0 && (
            <Pressable
              onPress={goToPrevious}
              style={({ pressed }) => [
                styles.navButton,
                pressed && { opacity: 0.6 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Previous page"
            >
              <Ionicons name="chevron-back" size={24} color={themeColors.accentPrimary} />
            </Pressable>
          )}
          
          <View style={{ flex: 1 }} />

          <Pressable
            onPress={goToNext}
            style={({ pressed }) => [
              styles.navButton,
              pressed && { opacity: 0.6 },
            ]}
            accessibilityRole="button"
            accessibilityLabel={currentPage === 2 ? 'Get started' : 'Next page'}
          >
            {currentPage === 2 ? (
              <Ionicons name="checkmark" size={24} color={themeColors.accentPrimary} />
            ) : (
              <Ionicons name="chevron-forward" size={24} color={themeColors.accentPrimary} />
            )}
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

// Feature Item Component
interface FeatureItemProps {
  icon: string;
  text: string;
  color: string;
}

function FeatureItem({ icon, text, color }: FeatureItemProps) {
  return (
    <View style={styles.featureItem}>
      <Ionicons name={icon as any} size={20} color={color} />
      <Text size="base" weight="regular" style={{ color, marginLeft: spacing.sm }}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  pagesContainer: {
    flexDirection: 'row',
    width: SCREEN_WIDTH * 3,
  },
  page: {
    width: SCREEN_WIDTH,
    flex: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xl,
    justifyContent: 'space-between',
  },
  heroSection: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroSectionPage1: {
    flex: 1.2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroSectionPage3: {
    flex: 0.8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconContainer: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: colors.light.backgroundSecondary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  lastPageIcon: {
    width: 160,
    height: 160,
    borderRadius: 80,
  },
  contentSection: {
    minHeight: 200,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.lg,
  },
  contentSectionPage1: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
  },
  contentSectionPage3: {
    flex: 1.2,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
  },
  title: {
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    textAlign: 'center',
    paddingHorizontal: spacing.md,
    width: '100%',
    flexShrink: 1,
  },
  description: {
    textAlign: 'center',
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
    width: '100%',
    flexShrink: 1,
  },
  recipeCardContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: spacing.lg,
    width: '100%',
    paddingHorizontal: spacing.md,
  },
  featureList: {
    gap: spacing.md,
    paddingHorizontal: spacing.md,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ctaContainer: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
  },
  navigationContainer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    backgroundColor: 'transparent',
  },
  indicators: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  indicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  indicatorActive: {
    width: 24,
  },
  buttonContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.light.backgroundSecondary,
    borderWidth: 2,
    borderColor: colors.light.accentPrimary,
    shadowColor: colors.light.accentPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
});
