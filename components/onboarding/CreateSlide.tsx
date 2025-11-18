import { useState, useRef, useEffect } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Animated,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@components/base';
import { RecipeCard } from '@components/recipe';
import { useTheme } from '@contexts';
import { TypingText } from './TypingText';
import { ContinueButton } from './ContinueButton';
import { RecipeDifficulty } from '@types';
import type { Recipe } from '@components/recipe/RecipeCard';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface CreateSlideProps {
  isVisible: boolean;
  onNext?: () => void;
}

// Hardcoded recipe data for onboarding demo
const DEMO_RECIPE: Recipe = {
  id: 'dc8c9128-0df3-4aeb-812e-62cbfbed516e',
  title: 'Fluffy Chocolate Chip Banana Pancakes',
  description: 'These fluffy pancakes combine ripe bananas with melty chocolate chips. A simple breakfast treat that\'s both comforting and delicious.',
  imageUrl: 'https://bfldeliveryprodeu4.blob.core.windows.net/results/13/20635891ce326e/91ce326ed63844a8961cd9fa158899a2/sample.jpeg?se=2025-11-13T04%3A06%3A46Z&sp=r&sv=2024-11-04&sr=b&rsct=image/jpeg&sig=%2BlFvOTvYytSNLT0Gmnhdk1Qu6701Ev3bzjVf8PPvTZs%3D',
  authorName: 'Forked',
  author: 'forked',
  prepTime: 10,
  cookTime: 15,
  timeMinutes: 25,
  servings: 3,
  difficulty: 'easy' as RecipeDifficulty,
  dietaryTags: [],
  style: 'professional',
};

export function CreateSlide({ isVisible, onNext }: CreateSlideProps) {
  const { colors } = useTheme();
  const [showRecipeCard, setShowRecipeCard] = useState(false);
  const cardFadeAnim = useRef(new Animated.Value(0)).current;
  const [hasAnimated, setHasAnimated] = useState(false);
  const [showContinueButton, setShowContinueButton] = useState(false);

  // Reset animations when slide becomes invisible
  useEffect(() => {
    if (!isVisible) {
      setShowRecipeCard(false);
      setHasAnimated(false);
      setShowContinueButton(false);
      cardFadeAnim.setValue(0);
    }
  }, [isVisible, cardFadeAnim]);

  const handleTypingDone = () => {
    if (!hasAnimated) {
      // Start recipe card fade-in 1s after typing completes
      setTimeout(() => {
        setShowRecipeCard(true);
        Animated.timing(cardFadeAnim, {
          toValue: 1,
          duration: 1500, // 1.5 seconds to fully fade in
          useNativeDriver: true,
        }).start(() => {
          setHasAnimated(true);
          // Show continue button 0.5s after animation completes
          if (onNext) {
            setTimeout(() => {
              setShowContinueButton(true);
            }, 500);
          }
        });
      }, 1000);
    }
  };

  return (
    <View style={[styles.container, { width: SCREEN_WIDTH }]}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View style={styles.content}>
            {/* Header */}
            <View style={styles.header}>
              <Text
                size="xl"
                weight="bold"
                style={[styles.title, { color: colors.text }]}
              >
                infinite recipes in your pocket
              </Text>
            </View>

            {/* Typing Demo */}
            <View style={[styles.typingContainer, { backgroundColor: colors.backgroundSecondary }]}>
              <TypingText
                text="chocolate chip banana pancakes"
                delay={1250}
                speed={35}
                onDone={handleTypingDone}
                size="lg"
                weight="semibold"
                color={colors.text}
                isVisible={isVisible}
              />
            </View>

            {/* Recipe Card */}
            {showRecipeCard && (
              <Animated.View
                style={[
                  styles.recipeCardContainer,
                  {
                    opacity: cardFadeAnim,
                    transform: [{
                      translateY: cardFadeAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [20, 0],
                      }),
                    }],
                  },
                ]}
              >
                <RecipeCard
                  recipe={DEMO_RECIPE}
                  variant="default"
                  index={0}
                />
              </Animated.View>
            )}

            {/* Continue Button */}
            {showContinueButton && onNext && (
              <ContinueButton
                onPress={onNext}
                style={{ marginTop: 8 }}
              />
            )}

            {/* Spacer for bottom */}
            <View style={styles.spacer} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 36,
    paddingBottom: 100,
  },
  content: {
    flex: 1,
    alignItems: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  title: {
    textAlign: 'center',
  },
  typingContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 12,
    marginBottom: 40,
    minWidth: 300,
    alignItems: 'center',
    // Add subtle shadow
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  recipeCardContainer: {
    width: '100%',
    maxWidth: 400,
  },
  spacer: {
    height: 40,
  },
});
