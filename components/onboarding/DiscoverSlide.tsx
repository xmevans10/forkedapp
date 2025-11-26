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
import { ContinueButton } from './ContinueButton';
import { RecipeDifficulty } from '@types';
import type { Recipe } from '@components/recipe/RecipeCard';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface DiscoverSlideProps {
  isVisible: boolean;
  onNext?: () => void;
}

// Hardcoded recipe data for onboarding demo - recipes from xmevans10
const DISCOVER_RECIPES: Recipe[] = [
  {
    id: 'a0378418-d159-434e-ac9e-3b8389f3dd2c',
    title: 'Creamy Tomato & Basil Pasta',
    description: 'A simple and comforting pasta dish featuring a rich tomato sauce, fresh basil, and a touch of cream.',
    imageUrl: 'https://xfredxwoohlabzvopfkw.supabase.co/storage/v1/object/public/recipe-images/cf5db65e-73ed-4d04-a6de-b2ff879ff1d5/a0378418-d159-434e-ac9e-3b8389f3dd2c.jpg',
    authorName: 'xmevans10',
    author: 'xmevans10',
    prepTime: 10,
    cookTime: 20,
    timeMinutes: 30,
    servings: 4,
    difficulty: 'easy' as RecipeDifficulty,
    dietaryTags: [],
    style: 'comfort',
  },
  {
    id: 'af92db99-55dc-4236-84eb-36aff18b9a07',
    title: 'Black Bean Tacos with Chipotle Crema',
    description: 'Flavorful and satisfying black bean tacos topped with a smoky chipotle crema. A quick and easy vegetarian meal perfect for any night of the week.',
    imageUrl: 'https://bfldeliveryprodeu4.blob.core.windows.net/results/ec/3109726fb50dc2/6fb50dc2543c4eaeacec7617ac74d03e/sample.jpeg?se=2025-10-31T18%3A21%3A51Z&sp=r&sv=2024-11-04&sr=b&rsct=image/jpeg&sig=PGPc3/227jUX971ZauKGR5i66PHPBMa%2B0VpQH43N%2BEU%3D',
    authorName: 'xmevans10',
    author: 'xmevans10',
    prepTime: 20,
    cookTime: 20,
    timeMinutes: 40,
    servings: 4,
    difficulty: 'easy' as RecipeDifficulty,
    dietaryTags: [],
    style: 'Mexican',
  },
  {
    id: '29b00aa4-7985-42a5-8cf1-2eb6fd11a053',
    title: "S'mores Pie",
    description: "A delightful and easy no-bake s'mores pie with a graham cracker crust, a creamy chocolate filling, and toasted marshmallow topping.",
    imageUrl: 'https://bfldeliveryprodeu4.blob.core.windows.net/results/a0/534998b3af4598/b3af4598b0d7424b99a8b612ece867aa/sample.jpeg?se=2025-11-02T02%3A05%3A35Z&sp=r&sv=2024-11-04&sr=b&rsct=image/jpeg&sig=xTd5Cy4Mf8492kyXZEzVoTxs560SqkgmEI8XcpqE4ho%3D',
    authorName: 'xmevans10',
    author: 'xmevans10',
    prepTime: 20,
    cookTime: 10,
    timeMinutes: 30,
    servings: 6,
    difficulty: 'easy' as RecipeDifficulty,
    dietaryTags: [],
    style: 'American',
  },
];

export function DiscoverSlide({ isVisible, onNext }: DiscoverSlideProps) {
  const { colors } = useTheme();
  const [visibleRecipes, setVisibleRecipes] = useState<boolean[]>([false, false, false]);
  const cardAnims = useRef(DISCOVER_RECIPES.map(() => new Animated.Value(0))).current;
  const [hasAnimated, setHasAnimated] = useState(false);
  const [showContinueButton, setShowContinueButton] = useState(false);

  useEffect(() => {
    if (isVisible && !hasAnimated) {
      // Start staggered fade-in animations for each recipe
      const timeouts = DISCOVER_RECIPES.map((_, index) => {
        return setTimeout(() => {
          setVisibleRecipes(prev => {
            const newVisible = [...prev];
            newVisible[index] = true;
            return newVisible;
          });

          Animated.timing(cardAnims[index], {
            toValue: 1,
            duration: 1200, // 1.2 seconds to fully fade in (20% less than 1.5s)
            useNativeDriver: true,
          }).start(() => {
            if (index === DISCOVER_RECIPES.length - 1) {
              setHasAnimated(true);
              // Show continue button 0.5s after last animation completes
              if (onNext) {
                setTimeout(() => {
                  setShowContinueButton(true);
                }, 500);
              }
            }
          });
        }, index * 1500); // 1.5s stagger delay between each recipe
      });

      return () => {
        timeouts.forEach(timeout => clearTimeout(timeout));
      };
    } else if (!isVisible) {
      // Reset animations when slide becomes invisible
      setVisibleRecipes([false, false, false]);
      cardAnims.forEach(anim => anim.setValue(0));
      setHasAnimated(false);
      setShowContinueButton(false);
    }
    return undefined;
  }, [isVisible, hasAnimated, cardAnims, onNext]);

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
                discover recipes in your feed
              </Text>
            </View>

            {/* Recipe Cards */}
            {DISCOVER_RECIPES.map((recipe, index) => (
              visibleRecipes[index] && (
                <Animated.View
                  key={recipe.id}
                  style={[
                    styles.recipeCardContainer,
                    {
                      opacity: cardAnims[index],
                      transform: [{
                        translateY: cardAnims[index].interpolate({
                          inputRange: [0, 1],
                          outputRange: [20, 0],
                        }),
                      }],
                    },
                  ]}
                >
                  <RecipeCard
                    recipe={recipe}
                    variant="default"
                    index={index}
                  />
                </Animated.View>
              )
            ))}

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
  recipeCardContainer: {
    width: '100%',
    maxWidth: 400,
    marginBottom: 20,
  },
  spacer: {
    height: 40,
  },
});
