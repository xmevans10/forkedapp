import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Easing, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './Text';
import { SkeletonLoader } from './SkeletonLoader';
import { useTheme } from '@contexts';
import { GeneratedRecipe } from '@services/recipeGeneration';

interface ProgressiveRecipeSkeletonProps {
  visible: boolean;
  isGenerating: boolean;
  currentRecipe: GeneratedRecipe | null;
  onComplete: () => void;
}

export function ProgressiveRecipeSkeleton({
  visible,
  isGenerating,
  currentRecipe,
  onComplete,
}: ProgressiveRecipeSkeletonProps) {
  const { colors } = useTheme();
  
  // Animation refs for progressive reveal
  const titleAnim = useRef(new Animated.Value(0)).current;
  const descriptionAnim = useRef(new Animated.Value(0)).current;
  const metadataAnim = useRef(new Animated.Value(0)).current;
  const tagsAnim = useRef(new Animated.Value(0)).current;
  const ingredientsAnim = useRef(new Animated.Value(0)).current;
  const stepsAnim = useRef(new Animated.Value(0)).current;
  const imageAnim = useRef(new Animated.Value(0)).current;
  const successAnim = useRef(new Animated.Value(0)).current;

  // Track what data is available
  const [dataAvailable, setDataAvailable] = React.useState({
    title: false,
    description: false,
    metadata: false,
    tags: false,
    ingredients: false,
    steps: false,
    image: false,
  });

  // Update data availability when recipe changes
  useEffect(() => {
    if (!currentRecipe) return;

    const newDataAvailable = {
      title: !!currentRecipe.title,
      description: !!currentRecipe.description,
      metadata: !!(currentRecipe.prepTime || currentRecipe.cookTime || currentRecipe.servings),
      tags: !!(currentRecipe.dietaryTags && currentRecipe.dietaryTags.length > 0),
      ingredients: !!(currentRecipe.ingredients && currentRecipe.ingredients.length > 0),
      steps: !!(currentRecipe.steps && currentRecipe.steps.length > 0),
      image: !!currentRecipe.imageUrl,
    };

    setDataAvailable(newDataAvailable);
  }, [currentRecipe]);

  // Animate sections as data becomes available
  useEffect(() => {
    if (!visible) return;

    const animateSection = (anim: Animated.Value, delay: number = 0) => {
      return Animated.timing(anim, {
        toValue: 1,
        duration: 600,
        delay,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      });
    };

    const animations: Animated.CompositeAnimation[] = [];

    // Title animation
    if (dataAvailable.title) {
      animations.push(animateSection(titleAnim, 0));
    }

    // Description animation
    if (dataAvailable.description) {
      animations.push(animateSection(descriptionAnim, 200));
    }

    // Metadata animation
    if (dataAvailable.metadata) {
      animations.push(animateSection(metadataAnim, 400));
    }

    // Tags animation
    if (dataAvailable.tags) {
      animations.push(animateSection(tagsAnim, 600));
    }

    // Ingredients animation
    if (dataAvailable.ingredients) {
      animations.push(animateSection(ingredientsAnim, 800));
    }

    // Steps animation
    if (dataAvailable.steps) {
      animations.push(animateSection(stepsAnim, 1000));
    }

    // Image animation
    if (dataAvailable.image) {
      animations.push(animateSection(imageAnim, 1200));
    }

    // Run animations
    if (animations.length > 0) {
      Animated.parallel(animations).start();
    }
  }, [visible, dataAvailable]);

  // Handle completion when generation finishes
  useEffect(() => {
    if (visible && !isGenerating && currentRecipe) {
      // Show success animation
      Animated.timing(successAnim, {
        toValue: 1,
        duration: 800,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }).start(() => {
        // Navigate after success animation
        setTimeout(() => {
          onComplete();
        }, 500);
      });
    }
  }, [visible, isGenerating, currentRecipe, onComplete]);

  const getAnimationStyle = (anim: Animated.Value) => ({
    opacity: anim,
    transform: [
      {
        translateY: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [20, 0],
        }),
      },
    ],
  });

  if (!visible) return null;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView style={styles.scrollView}>
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            {dataAvailable.title ? (
              <Animated.View style={getAnimationStyle(titleAnim)}>
                <Text size="xl" weight="bold" style={{ color: colors.text, marginBottom: 4 }}>
                  {currentRecipe?.title}
                </Text>
              </Animated.View>
            ) : (
              <SkeletonLoader width="80%" height={28} borderRadius={8} />
            )}
            
            {dataAvailable.description ? (
              <Animated.View style={getAnimationStyle(descriptionAnim)}>
                <Text size="sm" style={{ color: colors.textSecondary }}>
                  {currentRecipe?.description}
                </Text>
              </Animated.View>
            ) : (
              <SkeletonLoader width="95%" height={16} borderRadius={6} style={{ marginTop: 8 }} />
            )}
          </View>
        </View>

        {/* Metadata Row */}
        <Animated.View style={[styles.metadataRow, getAnimationStyle(metadataAnim)]}>
          {dataAvailable.metadata ? (
            <>
              <View style={styles.metadataItem}>
                <Ionicons name="time-outline" size={18} color={colors.accentPrimary} />
                <Text size="sm" style={{ color: colors.text, marginLeft: 4 }}>
                  {currentRecipe?.prepTime || 0}m prep
                </Text>
              </View>
              <View style={styles.metadataItem}>
                <Ionicons name="flame-outline" size={18} color={colors.accentPrimary} />
                <Text size="sm" style={{ color: colors.text, marginLeft: 4 }}>
                  {currentRecipe?.cookTime || 0}m cook
                </Text>
              </View>
              <View style={styles.metadataItem}>
                <Ionicons name="people-outline" size={18} color={colors.accentPrimary} />
                <Text size="sm" style={{ color: colors.text, marginLeft: 4 }}>
                  {currentRecipe?.servings || 4} servings
                </Text>
              </View>
            </>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <SkeletonLoader width={60} height={16} borderRadius={4} style={{ marginRight: 20 }} />
              <SkeletonLoader width={60} height={16} borderRadius={4} style={{ marginRight: 20 }} />
              <SkeletonLoader width={80} height={16} borderRadius={4} />
            </View>
          )}
        </Animated.View>

        {/* Dietary Tags */}
        <Animated.View style={[styles.tagsContainer, getAnimationStyle(tagsAnim)]}>
          {dataAvailable.tags && currentRecipe?.dietaryTags ? (
            currentRecipe.dietaryTags.map((tag, index) => (
              <View key={index} style={[styles.dietaryTag, { marginRight: 8, marginBottom: 8 }]}>
                <Text size="sm" style={{ color: colors.textSecondary }}>{tag}</Text>
              </View>
            ))
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              <SkeletonLoader width={60} height={24} borderRadius={12} style={{ marginRight: 8, marginBottom: 8 }} />
              <SkeletonLoader width={80} height={24} borderRadius={12} style={{ marginRight: 8, marginBottom: 8 }} />
              <SkeletonLoader width={70} height={24} borderRadius={12} style={{ marginRight: 8, marginBottom: 8 }} />
            </View>
          )}
        </Animated.View>

        {/* Ingredients Section */}
        <Animated.View style={[styles.section, getAnimationStyle(ingredientsAnim)]}>
          <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 16 }}>
            Ingredients
          </Text>
          {dataAvailable.ingredients && currentRecipe?.ingredients ? (
            currentRecipe.ingredients.map((ingredient, index) => (
              <View key={index} style={styles.ingredientItem}>
                <View style={styles.checkbox} />
                <Text size="base" style={{ color: colors.text, flex: 1 }}>
                  {ingredient.amount} {ingredient.unit} {ingredient.name}
                </Text>
              </View>
            ))
          ) : (
            <>
              {[1, 2, 3, 4, 5].map((_, index) => (
                <View key={index} style={styles.ingredientItem}>
                  <SkeletonLoader width={20} height={20} borderRadius={4} />
                  <SkeletonLoader width={`${60 + Math.random() * 30}%`} height={16} borderRadius={4} style={{ marginLeft: 12 }} />
                </View>
              ))}
            </>
          )}
        </Animated.View>

        {/* Steps Section */}
        <Animated.View style={[styles.section, getAnimationStyle(stepsAnim)]}>
          <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 16 }}>
            Instructions
          </Text>
          {dataAvailable.steps && currentRecipe?.steps ? (
            currentRecipe.steps.map((step, index) => (
              <View key={index} style={styles.stepItem}>
                <View style={styles.stepNumber}>
                  <Text size="base" weight="bold" style={{ color: colors.accentPrimary }}>
                    {index + 1}
                  </Text>
                </View>
                <Text size="base" style={{ color: colors.text, flex: 1 }}>
                  {step}
                </Text>
              </View>
            ))
          ) : (
            <>
              {[1, 2, 3, 4].map((_, index) => (
                <View key={index} style={styles.stepItem}>
                  <SkeletonLoader width={24} height={24} borderRadius={12} style={{ marginRight: 12 }} />
                  <SkeletonLoader width={`${70 + Math.random() * 20}%`} height={16} borderRadius={4} />
                </View>
              ))}
            </>
          )}
        </Animated.View>

        {/* Image Section */}
        <Animated.View style={[styles.imageSection, getAnimationStyle(imageAnim)]}>
          {dataAvailable.image && currentRecipe?.imageUrl ? (
            <View style={[styles.imageContainer, { backgroundColor: colors.backgroundSecondary }]}>
              <Text size="base" style={{ color: colors.textSecondary, textAlign: 'center' }}>
                📸 Recipe Image Generated
              </Text>
            </View>
          ) : (
            <SkeletonLoader width="100%" height={200} borderRadius={12} />
          )}
        </Animated.View>

        {/* Success Message */}
        <Animated.View style={[styles.successContainer, getAnimationStyle(successAnim)]}>
          <Text size="lg" weight="bold" style={{ color: colors.accentPrimary, textAlign: 'center' }}>
            Recipe Complete! 🎉
          </Text>
          <Text size="sm" style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 8 }}>
            Redirecting to your cookbook...
          </Text>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 99999,
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 16,
  },
  metadataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginBottom: 16,
  },
  metadataItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 20,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 24,
    marginBottom: 16,
  },
  section: {
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  ingredientItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#ddd',
    marginRight: 12,
  },
  stepItem: {
    flexDirection: 'row',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  stepNumber: {
    marginRight: 12,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dietaryTag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E2E0',
    backgroundColor: '#F5F3F0',
  },
  imageSection: {
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  imageContainer: {
    height: 200,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successContainer: {
    paddingHorizontal: 24,
    paddingBottom: 40,
    alignItems: 'center',
  },
});

