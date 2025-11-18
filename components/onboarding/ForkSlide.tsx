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
import type { Recipe } from '@components/recipe/RecipeCard';
import { RecipeDifficulty } from '@types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface ForkSlideProps {
  isVisible: boolean;
  onNext?: () => void;
}

// Chocolate chip pancakes recipe (from CreateSlide)
const CHOCOLATE_CHIP_RECIPE: Recipe = {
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

// Actual blueberry pancakes recipe (forked from xmevans10)
const BLUEBERRY_RECIPE: Recipe = {
  id: '6546ceed-2095-4b30-a6a2-dc97a24c874e',
  title: 'Forked Fluffy Blueberry Banana Pancakes',
  description: 'Fluffy, flavorful pancakes bursting with sweet blueberries and ripe banana. A delightful and comforting breakfast treat.',
  imageUrl: 'https://bfldeliverysc.blob.core.windows.net/results/bf/62277166bcbfba/66bcbfba400a440fa901c12ca1d58db4/sample.jpeg?se=2025-11-15T16%3A47%3A03Z&sp=r&sv=2024-11-04&sr=b&rsct=image/jpeg&sig=5GrEGaORebBQfl5B0PKqdusJ9KMDKh7%2BrJ%2BbXpRPllY%3D',
  authorName: 'xmevans10',
  author: 'xmevans10',
  prepTime: 10,
  cookTime: 15,
  timeMinutes: 25,
  servings: 4,
  difficulty: 'easy' as RecipeDifficulty,
  dietaryTags: [],
  style: 'professional',
};

export function ForkSlide({ isVisible, onNext }: ForkSlideProps) {
  const { colors } = useTheme();
  const [showBlueberryRecipe, setShowBlueberryRecipe] = useState(false);
  const blueberryCardFadeAnim = useRef(new Animated.Value(0)).current;
  const [hasAnimated, setHasAnimated] = useState(false);
  const [showContinueButton, setShowContinueButton] = useState(false);

  // Reset animations when slide becomes invisible
  useEffect(() => {
    if (!isVisible) {
      setShowBlueberryRecipe(false);
      setHasAnimated(false);
      setShowContinueButton(false);
      blueberryCardFadeAnim.setValue(0);
    }
  }, [isVisible, blueberryCardFadeAnim]);

  const handleTypingDone = () => {
    if (!hasAnimated) {
      // Start blueberry recipe card fade-in 1s after typing completes
      setTimeout(() => {
        setShowBlueberryRecipe(true);
        Animated.timing(blueberryCardFadeAnim, {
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
                fork any recipe to make it your own
              </Text>
            </View>

            {/* Original Recipe Card */}
            <View style={styles.originalRecipeContainer}>
              <RecipeCard
                recipe={CHOCOLATE_CHIP_RECIPE}
                variant="default"
                index={0}
              />
            </View>

            {/* Remix Modal UI */}
            <View style={[styles.remixModalContainer, { backgroundColor: colors.background, borderColor: colors.border }]}>
              {/* Header */}
              <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
                <View style={styles.closeButton}>
                  {/* Empty close button space to match actual modal layout */}
                </View>
                <Text size="lg" weight="semibold" style={{ color: colors.text }}>
                  Fork Recipe
                </Text>
                <View style={styles.placeholder} />
              </View>

              {/* Content */}
              <View style={styles.modalContent}>
                {/* Original Recipe Context */}
                <View style={[styles.recipeContext, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <Text size="sm" weight="medium" style={{ color: colors.textSecondary }}>
                      Original Recipe
                    </Text>
                  </View>
                  <Text size="base" weight="semibold" style={{ color: colors.text, marginBottom: 4 }}>
                    {CHOCOLATE_CHIP_RECIPE.title}
                  </Text>
                  <Text size="sm" style={{ color: colors.textSecondary, fontStyle: 'italic' }}>
                    {CHOCOLATE_CHIP_RECIPE.description}
                  </Text>
                </View>

                {/* Instructions */}
                <View style={styles.instructions}>
                  <Text size="base" weight="medium" style={{ color: colors.text, marginBottom: 8 }}>
                    What changes would you like to make?
                  </Text>
                  <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 20 }}>
                    Describe how you want to modify this recipe. For example: "Make it vegetarian", "Add more spice", "Reduce cooking time", etc.
                  </Text>
                </View>

                {/* Text Input with Typing Animation */}
                <View style={styles.inputContainer}>
                  <View style={[
                    styles.textInput,
                    {
                      backgroundColor: colors.backgroundSecondary,
                      borderColor: colors.border,
                    }
                  ]}>
                    <TypingText
                      text="make them blueberry pancakes without chocolate chips"
                      delay={1250}
                      speed={35}
                      onDone={handleTypingDone}
                      size="base"
                      weight="regular"
                      color={colors.text}
                      enableCursor={true}
                      isVisible={isVisible}
                    />
                  </View>
                </View>
              </View>
            </View>

            {/* Remixed Recipe Card */}
            {showBlueberryRecipe && (
              <Animated.View
                style={[
                  styles.remixedRecipeContainer,
                  {
                    opacity: blueberryCardFadeAnim,
                    transform: [{
                      translateY: blueberryCardFadeAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [20, 0],
                      }),
                    }],
                  },
                ]}
              >
                <RecipeCard
                  recipe={BLUEBERRY_RECIPE}
                  variant="default"
                  index={1}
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
  originalRecipeContainer: {
    width: '100%',
    maxWidth: 400,
    marginBottom: 24,
  },
  remixModalContainer: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    marginBottom: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  closeButton: {
    padding: 4,
  },
  placeholder: {
    width: 32,
  },
  modalContent: {
    padding: 20,
  },
  recipeContext: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 24,
  },
  instructions: {
    marginBottom: 20,
  },
  inputContainer: {
    flex: 1,
  },
  textInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    minHeight: 120,
  },
  remixedRecipeContainer: {
    width: '100%',
    maxWidth: 400,
  },
  spacer: {
    height: 40,
  },
});
