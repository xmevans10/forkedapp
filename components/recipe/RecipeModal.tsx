import { useState, useEffect, useMemo, useRef } from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet, Modal, Alert, Image, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Animated } from 'react-native';
import LottieView from 'lottie-react-native';
import { FlashList } from '@shopify/flash-list';
import * as Haptics from 'expo-haptics';
import { Text } from '@components/base';
import { CommentList } from './CommentList';
import { CommentInput } from './CommentInput';
import { ServingsScaler } from './ServingsScaler';
import { CookingStepperSheet } from './CookingStepperSheet';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores';
import { GeneratedRecipe } from '@services/recipeGeneration';
import { getRecipeComments, createComment, deleteComment } from '@services/comments';
import type { CommentWithAuthor } from '@types';
import { validateRecipe, sanitizeRecipe, safeArray, logTelemetry, formatIngredientDisplay, scaleIngredientQuantity } from '@utils';
import { useParallaxHeader } from '@hooks/useRecipeAnimations';
import { recipeTokens } from '@constants/recipeTokens';
import checkAnimation from '@assets/animations/checkbox-check.json';
import uncheckAnimation from '@assets/animations/checkbox-uncheck.json';

type TabType = 'ingredients' | 'steps' | 'comments';

interface RecipeModalProps {
  recipe: (GeneratedRecipe & { id?: string; remixes_count?: number }) | null;
  isOpen: boolean;
  onClose: () => void;
  isInCookbook?: boolean;
  onRemix?: () => void;
}

// Lottie Checkbox Component
interface LottieCheckboxProps {
  checked: boolean;
  onPress: () => void;
  size?: number;
}

const LottieCheckbox: React.FC<LottieCheckboxProps> = ({ checked, onPress, size = 24 }) => {
  const lottieRef = useRef<LottieView>(null);

  useEffect(() => {
    if (checked) {
      lottieRef.current?.play(0, 30); // Play forward
    } else {
      lottieRef.current?.play(30, 0); // Play backward
    }
  }, [checked]);

  return (
    <TouchableOpacity onPress={onPress} style={{ width: size, height: size }}>
      <LottieView
        ref={lottieRef}
        source={checked ? checkAnimation : uncheckAnimation}
        style={{ width: size, height: size }}
        loop={false}
        autoPlay={false}
      />
    </TouchableOpacity>
  );
};

// Enhanced type guard with logging
function ensureString(value: unknown, fallback: string, context: string): string {
  if (typeof value === 'string') {
    return value;
  }
  if (value === null || value === undefined) {
    console.warn(`[RecipeModal] ${context}: null/undefined value, using fallback`);
    return fallback;
  }
  console.warn(`[RecipeModal] ${context}: non-string value (${typeof value}), converting to string`);
  return String(value);
}

// Enhanced array parser with better error handling
function parseJsonArraySafe(value: unknown, context: string): unknown[] | null {
  if (Array.isArray(value)) {
    return value;
  }
  
  if (typeof value === 'string' && value.trim().length > 0) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        console.log(`[RecipeModal] ${context}: Successfully parsed JSON string to array`);
        return parsed;
      } else {
        console.warn(`[RecipeModal] ${context}: Parsed JSON is not an array, got ${typeof parsed}`);
        return null;
      }
    } catch (error) {
      console.error(`[RecipeModal] ${context}: Failed to parse JSON:`, error, 'Value:', value.substring(0, 100));
      return null;
    }
  }
  
  console.warn(`[RecipeModal] ${context}: Value is not array or parseable string, got ${typeof value}`);
  return null;
}

export const RecipeModal = ({ recipe, isOpen, onClose, isInCookbook = false, onRemix }: RecipeModalProps) => {

  const { colors } = useTheme();
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<TabType>('ingredients');
  const [checkedIngredients, setCheckedIngredients] = useState<Set<number>>(new Set());
  const [checkedSteps, setCheckedSteps] = useState<Set<number>>(new Set());
  const [servingsMultiplier, setServingsMultiplier] = useState(1);
  const [isStepperVisible, setIsStepperVisible] = useState(false);
  
  // Animation values
  const scrollY = useRef(new Animated.Value(0)).current;
  const { width: screenWidth } = Dimensions.get('window');
  const HEADER_HEIGHT = screenWidth * (9 / 16); // 16:9 aspect ratio
  
  // Parallax header animation
  const headerStyle = useParallaxHeader(scrollY, HEADER_HEIGHT);
  const scrollHandler = (event: any) => {
    scrollY.setValue(event.nativeEvent.contentOffset.y);
  };
  
  const [comments, setComments] = useState<CommentWithAuthor[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [commentCount, setCommentCount] = useState(0);
  const [remixSource, setRemixSource] = useState<any>(null);

  const toggleIngredient = (index: number) => {
    const newChecked = new Set(checkedIngredients);
    if (newChecked.has(index)) {
      newChecked.delete(index);
    } else {
      newChecked.add(index);
    }
    setCheckedIngredients(newChecked);
    
    // Haptic feedback
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const toggleStep = (index: number) => {
    const newChecked = new Set(checkedSteps);
    if (newChecked.has(index)) {
      newChecked.delete(index);
    } else {
      newChecked.add(index);
    }
    setCheckedSteps(newChecked);
    
    // Haptic feedback
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleServingsChange = (servings: number, multiplier: number) => {
    setServingsMultiplier(multiplier);
  };

  useEffect(() => {
    if (isOpen && recipe) {
      const validation = validateRecipe(recipe);
      if (!validation.valid) {
        console.warn('[RecipeModal] Malformed recipe:', {
          reasonCode: validation.reasonCode,
          errors: validation.errors,
        });
        
        logTelemetry('malformed_recipe_displayed', { 
          recipe_id: recipe.id, 
          reasonCode: validation.reasonCode,
          errors: validation.errors,
          timestamp: Date.now(),
        });
        
        const message = validation.reasonCode === 'empty_title' 
          ? 'Recipe title is missing or empty.' 
          : validation.reasonCode === 'invalid_ingredients'
          ? 'Some ingredients may be incomplete.'
          : validation.reasonCode === 'invalid_steps'
          ? 'Some steps may be incomplete.'
          : 'Some recipe details may be incomplete.';
        
        Alert.alert('Recipe Data Issue', message);
      }
    }
  }, [isOpen, recipe]);

  useEffect(() => {
    if (isOpen && recipe?.id) {
      loadComments();
      loadRemixInfo();
    } else {
      setComments([]);
      setCommentCount(0);
      setRemixSource(null);
    }
  }, [isOpen, recipe?.id]);

  const loadRemixInfo = async () => {
    if (!recipe?.id) return;

    try {
      const { getRemixSource } = await import('@services/recipes');
      const source = await getRemixSource(recipe.id);
      setRemixSource(source);
    } catch (error) {
      console.error('Failed to load remix info:', error);
    }
  };

  const loadComments = async () => {
    if (!recipe?.id) return;

    setIsLoadingComments(true);
    try {
      const { data, error } = await getRecipeComments(recipe.id, 50, 0);
      if (error) {
        console.error('Error loading comments:', error);
      } else {
        setComments(data || []);
        setCommentCount(data?.length || 0);
      }
    } catch (error) {
      console.error('Failed to load comments:', error);
    } finally {
      setIsLoadingComments(false);
    }
  };

  const handleCreateComment = async (text: string) => {
    if (!recipe?.id) {
      Alert.alert('Save Recipe First', 'Please save this recipe before commenting.');
      return;
    }
    
    if (!user?.id) {
      Alert.alert('Login Required', 'Please log in to comment.');
      return;
    }

    try {
      const { error } = await createComment(recipe.id, user.id, text);
      if (error) {
        Alert.alert('Error', 'Failed to post comment. Please try again.');
      } else {
        await loadComments();
      }
    } catch (error) {
      console.error('Failed to create comment:', error);
      Alert.alert('Error', 'Failed to post comment. Please try again.');
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!user?.id) return;

    try {
      const { success, error } = await deleteComment(commentId, user.id);
      if (error || !success) {
        throw new Error('Failed to delete');
      }
      await loadComments();
    } catch (error) {
      console.error('Failed to delete comment:', String(error));
      throw error;
    }
  };

  // CRITICAL FIX: More robust recipe data processing
  const safeRecipe = useMemo(() => {
    if (!recipe) return null;

    const recipeData = recipe as any;


    // ENHANCED: Parse arrays with better error handling
    const parsedIngredients = parseJsonArraySafe(recipeData.ingredients, 'ingredients');
    const parsedSteps = parseJsonArraySafe(recipeData.steps, 'steps');

    const normalizedIngredients = parsedIngredients ?? [];
    const normalizedSteps = parsedSteps ?? [];


    // Build source object with normalized arrays
    const camelCaseSource = {
      ...recipeData,
      title: ensureString(recipeData.title, 'Untitled Recipe', 'title'),
      description: ensureString(recipeData.description, '', 'description'),
      prompt: ensureString(
        recipeData.prompt ?? recipeData.original_prompt ?? recipeData.prompt_text ?? recipeData.title,
        '',
        'prompt'
      ),
      caption: recipeData.caption ? ensureString(recipeData.caption, '', 'caption') : undefined,
      ingredients: normalizedIngredients,
      steps: normalizedSteps,
      dietaryTags: Array.isArray(recipeData.dietaryTags) 
        ? recipeData.dietaryTags 
        : Array.isArray(recipeData.dietary_tags) 
        ? recipeData.dietary_tags 
        : [],
      customTags: Array.isArray(recipeData.customTags)
        ? recipeData.customTags
        : Array.isArray(recipeData.custom_tags)
        ? recipeData.custom_tags
        : [],
      mealType: recipeData.mealType ?? recipeData.meal_type,
      spiceLevel: recipeData.spiceLevel ?? recipeData.spice_level,
      courseType: recipeData.courseType ?? recipeData.course_type,
    };

    // Sanitize the recipe
    const sanitized = sanitizeRecipe(camelCaseSource);


    const coerceNumber = (value: unknown, fallback: number): number => {
      if (typeof value === 'number' && Number.isFinite(value)) {
        return value;
      }
      if (typeof value === 'string') {
        const parsed = Number(value);
        if (Number.isFinite(parsed)) {
          return parsed;
        }
      }
      return fallback;
    };

    return {
      ...recipeData,
      ...sanitized,
      title: ensureString(sanitized.title, 'Untitled Recipe', 'sanitized.title'),
      description: ensureString(sanitized.description, '', 'sanitized.description'),
      prompt: ensureString(sanitized.prompt, '', 'sanitized.prompt'),
      caption: sanitized.caption ? ensureString(sanitized.caption, '', 'sanitized.caption') : undefined,
      dietaryTags: safeArray(sanitized.dietaryTags).map(tag => ensureString(tag, '', 'dietaryTag')),
      customTags: safeArray(sanitized.customTags).map(tag => ensureString(tag, '', 'customTag')),
      mealType: sanitized.mealType,
      spiceLevel: sanitized.spiceLevel,
      courseType: sanitized.courseType,
      ingredients: safeArray(sanitized.ingredients),
      steps: safeArray(sanitized.steps),
      prepTime: coerceNumber(recipeData.prepTime ?? recipeData.prep_time ?? sanitized.prepTime, 0),
      cookTime: coerceNumber(recipeData.cookTime ?? recipeData.cook_time ?? sanitized.cookTime, 0),
      servings: coerceNumber(recipeData.servings ?? sanitized.servings, 4),
      remixes_count: coerceNumber(recipeData.remixes_count, 0),
    };
  }, [recipe]);

  // CRITICAL FIX: Ensure ingredientTexts always returns string[] with servings scaling
  const ingredientTexts = useMemo<string[]>(() => {
    if (!safeRecipe) return [];

    const items = safeArray(safeRecipe.ingredients)
      .map((ingredient, idx) => {
        try {
          // Scale ingredient by servings multiplier
          const scaledIngredient = scaleIngredientQuantity(ingredient, servingsMultiplier);
          
          // Ensure ingredient is an object
          if (typeof scaledIngredient === 'string') {
            return scaledIngredient.trim();
          }
          
          if (!scaledIngredient || typeof scaledIngredient !== 'object') {
            return '';
          }

          const formatted = formatIngredientDisplay(scaledIngredient as any);
          const result = ensureString(formatted, '', `ingredient[${idx}]`).trim();
          
          return result;
        } catch (error) {
          console.error('[RecipeModal] Failed to format ingredient:', ingredient, error);
          return '';
        }
      })
      .filter((text) => text.length > 0);

    return items;
  }, [safeRecipe, servingsMultiplier]);

  // CRITICAL FIX: Ensure stepTexts always returns string[]
  const stepTexts = useMemo<string[]>(() => {
    if (!safeRecipe) return [];


    const stepsList = safeArray(safeRecipe.steps)
      .map((step, idx) => {
        // Handle string format (legacy bot recipes)
        if (typeof step === 'string') {
          return step.trim();
        }

        // Handle object format (current user recipes and new bot recipes)
        if (step && typeof step === 'object') {
          const candidate = (step as any).instruction ?? (step as any).text ?? '';
          const result = ensureString(candidate, '', `step[${idx}]`).trim();
          return result;
        }

        // Handle null/undefined
        if (step === null || step === undefined) {
          return '';
        }

        // Fallback: convert to string
        return ensureString(step, '', `step[${idx}]`).trim();
      })
      .filter((text) => text.length > 0);


    return stepsList;
  }, [safeRecipe]);

  if (!safeRecipe) return null;

  // CRITICAL: Ensure all rendered strings are properly typed
  const titleText = ensureString(safeRecipe.title, 'Untitled Recipe', 'final.title');
  const descriptionText = ensureString(safeRecipe.description, '', 'final.description');
  const promptText = ensureString(safeRecipe.prompt, '', 'final.prompt').trim();

  return (
    <Modal
      visible={isOpen}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Parallax Header with Image */}
        <Animated.ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          onScroll={scrollHandler}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          stickyHeaderIndices={[1]} // Make tabs sticky
        >
          {/* Header Image */}
          <Animated.View style={[styles.headerImageContainer, { height: HEADER_HEIGHT }]}>
            <Animated.Image
              source={
                safeRecipe?.image_url
                  ? { uri: safeRecipe.image_url }
                  : require('@assets/icon.png') // Placeholder
              }
              style={[styles.headerImage, headerStyle]}
              resizeMode="cover"
            />
            {/* Gradient Overlay */}
            <View style={styles.gradientOverlay} />
            {/* Close Button */}
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={28} color="white" />
            </TouchableOpacity>
            {/* Title Overlay */}
            <View style={styles.titleOverlay}>
              <Text size="xl" weight="bold" style={{ color: 'white', marginBottom: 4 }}>
                {titleText.toLowerCase()}
              </Text>
              <Text size="sm" style={{ color: 'rgba(255,255,255,0.8)' }}>
                {descriptionText}
              </Text>
            </View>
          </Animated.View>

          {/* Tabs */}
          <View style={[styles.tabs, { backgroundColor: colors.background, borderBottomColor: colors.border }]}>
            <TouchableOpacity
              style={[
                styles.tab,
                activeTab === 'ingredients' && { borderBottomColor: colors.accentPrimary, borderBottomWidth: 2 }
              ]}
              onPress={() => setActiveTab('ingredients')}
            >
              <Text 
                size="base" 
                weight={activeTab === 'ingredients' ? 'bold' : 'regular'}
                style={{ color: activeTab === 'ingredients' ? colors.text : colors.textSecondary }}
              >
                Ingredients
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.tab,
                activeTab === 'steps' && { borderBottomColor: colors.accentPrimary, borderBottomWidth: 2 }
              ]}
              onPress={() => setActiveTab('steps')}
            >
              <Text 
                size="base" 
                weight={activeTab === 'steps' ? 'bold' : 'regular'}
                style={{ color: activeTab === 'steps' ? colors.text : colors.textSecondary }}
              >
                Steps
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.tab,
                activeTab === 'comments' && { borderBottomColor: colors.accentPrimary, borderBottomWidth: 2 }
              ]}
              onPress={() => setActiveTab('comments')}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text 
                  size="base" 
                  weight={activeTab === 'comments' ? 'bold' : 'regular'}
                  style={{ color: activeTab === 'comments' ? colors.text : colors.textSecondary }}
                >
                  Comments
                </Text>
                {commentCount > 0 && (
                  <View style={[styles.commentBadge, { backgroundColor: colors.accentPrimary }]}>
                    <Text size="xs" weight="semibold" style={{ color: colors.background }}>
                      {commentCount}
                    </Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
          </View>

          {/* Start Cooking Button (only in cookbook mode) */}
          {isInCookbook && (activeTab === 'ingredients' || activeTab === 'steps') && (
            <View style={styles.startCookingContainer}>
              <TouchableOpacity
                onPress={() => setIsStepperVisible(true)}
                style={[styles.startCookingButton, { backgroundColor: colors.accentPrimary }]}
                accessibilityRole="button"
                accessibilityLabel="Start cooking mode"
                accessibilityHint="Opens step-by-step cooking guide"
              >
                <Ionicons name="restaurant" size={20} color={colors.background} />
                <Text size="base" weight="semibold" style={{ color: colors.background, marginLeft: 8 }}>
                  Start Cooking
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Metadata Row */}
          <View style={styles.metadataRow}>
            <View style={styles.metadataItem}>
              <Ionicons name="time-outline" size={18} color={colors.accentPrimary} />
              <Text size="sm" style={{ color: colors.text, marginLeft: 4 }}>
                {String(safeRecipe.prepTime || 0)}m prep
              </Text>
            </View>
            <View style={styles.metadataItem}>
              <Ionicons name="flame-outline" size={18} color={colors.accentPrimary} />
              <Text size="sm" style={{ color: colors.text, marginLeft: 4 }}>
                {String(safeRecipe.cookTime || 0)}m cook
              </Text>
            </View>
            <View style={styles.metadataItem}>
              <Ionicons name="people-outline" size={18} color={colors.accentPrimary} />
              <Text size="sm" style={{ color: colors.text, marginLeft: 4 }}>
                {String(Math.round((safeRecipe.servings || 4) * servingsMultiplier))} servings
              </Text>
            </View>
          </View>

          {/* Remix Information */}
          {(remixSource || (safeRecipe.remixes_count && safeRecipe.remixes_count > 0)) && (
            <View style={[styles.remixSection, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}>
              {remixSource && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <Ionicons name="git-branch-outline" size={16} color={colors.accentPrimary} />
                  <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap' }}>
                    <Text size="sm" style={{ color: colors.textSecondary }}>
                      Remixed from 
                    </Text>
                    <Text size="sm" weight="semibold" style={{ color: colors.text, marginLeft: 4 }}>
                      {ensureString(remixSource.title, 'Unknown Recipe', 'remixSource.title')}
                    </Text>
                  </View>
                </View>
              )}
              
              {typeof safeRecipe.remixes_count === 'number' && safeRecipe.remixes_count > 0 && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="git-branch" size={16} color={colors.accentPrimary} />
                  <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap' }}>
                    <Text size="sm" style={{ color: colors.textSecondary }}>
                      This recipe has been remixed 
                    </Text>
                    <Text size="sm" weight="semibold" style={{ color: colors.text, marginLeft: 4 }}>
                      {String(safeRecipe.remixes_count)} {safeRecipe.remixes_count === 1 ? 'time' : 'times'}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          )}

          {/* Original Prompt */}
          {promptText.length > 0 && (
            <View style={[styles.promptSection, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <Ionicons name="bulb-outline" size={16} color={colors.textSecondary} />
                <Text size="sm" weight="medium" style={{ color: colors.textSecondary }}>
                  Original Prompt
                </Text>
              </View>
              <Text size="sm" style={{ color: colors.text }}>
                {promptText}
              </Text>
            </View>
          )}

          {/* Remix Button */}
          {onRemix && (
            <TouchableOpacity 
              onPress={onRemix}
              style={[styles.remixButton, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}
            >
              <Ionicons name="git-branch-outline" size={20} color={colors.accentPrimary} />
              <Text size="base" weight="medium" style={{ color: colors.accentPrimary }}>
                Remix this recipe
              </Text>
            </TouchableOpacity>
          )}

          {/* Tab Content */}
          {activeTab === 'comments' ? (
            <View style={styles.content}>
              <CommentList
                comments={comments}
                currentUserId={user?.id}
                onDelete={handleDeleteComment}
                isLoading={isLoadingComments}
                onRefresh={loadComments}
              />
              {user && (
                <View style={{ marginTop: 16 }}>
                  <CommentInput
                    userAvatarUrl={user.avatar_url}
                    onSubmit={handleCreateComment}
                  />
                </View>
              )}
            </View>
          ) : (
            <View style={styles.content}>
              {/* ServingsScaler for Ingredients Tab */}
              {activeTab === 'ingredients' && (
                <ServingsScaler
                  initialServings={safeRecipe.servings || 4}
                  onServingsChange={handleServingsChange}
                />
              )}

              {activeTab === 'ingredients' && (
                <View>
                  {ingredientTexts.length > 30 ? (
                    <FlashList
                      data={ingredientTexts}
                      estimatedItemSize={52}
                      renderItem={({ item: ingredientText, index }) => (
                        isInCookbook ? (
                          <TouchableOpacity
                            style={styles.ingredientItem}
                            onPress={() => toggleIngredient(index)}
                          >
                            <LottieCheckbox
                              checked={checkedIngredients.has(index)}
                              onPress={() => toggleIngredient(index)}
                              size={24}
                            />
                            <Text
                              size="base"
                              style={{
                                color: checkedIngredients.has(index) ? colors.textSecondary : colors.text,
                                marginLeft: 12,
                                flex: 1,
                                textDecorationLine: checkedIngredients.has(index) ? 'line-through' : 'none',
                              }}
                            >
                              {ingredientText}
                            </Text>
                          </TouchableOpacity>
                        ) : (
                          <View style={styles.ingredientItem}>
                            <Text
                              size="base"
                              style={{
                                color: colors.text,
                                flex: 1,
                              }}
                            >
                              • {ingredientText}
                            </Text>
                          </View>
                        )
                      )}
                      keyExtractor={(_, index) => index.toString()}
                      showsVerticalScrollIndicator={false}
                    />
                  ) : (
                    ingredientTexts.map((ingredientText, index) => (
                      isInCookbook ? (
                        <TouchableOpacity
                          key={index}
                          style={styles.ingredientItem}
                          onPress={() => toggleIngredient(index)}
                        >
                          <LottieCheckbox
                            checked={checkedIngredients.has(index)}
                            onPress={() => toggleIngredient(index)}
                            size={24}
                          />
                          <Text
                            size="base"
                            style={{
                              color: checkedIngredients.has(index) ? colors.textSecondary : colors.text,
                              marginLeft: 12,
                              flex: 1,
                              textDecorationLine: checkedIngredients.has(index) ? 'line-through' : 'none',
                            }}
                          >
                            {ingredientText}
                          </Text>
                        </TouchableOpacity>
                      ) : (
                        <View key={index} style={styles.ingredientItem}>
                          <Text
                            size="base"
                            style={{
                              color: colors.text,
                              flex: 1,
                            }}
                          >
                            • {ingredientText}
                          </Text>
                        </View>
                      )
                    ))
                  )}
                </View>
              )}

              {activeTab === 'steps' && (
                <View>
                  {stepTexts.map((stepText, index) => (
                    isInCookbook ? (
                      <TouchableOpacity
                        key={index}
                        style={[styles.stepItem, { borderBottomColor: colors.border }]}
                        onPress={() => toggleStep(index)}
                      >
                        <View style={styles.stepNumber}>
                          <LottieCheckbox
                            checked={checkedSteps.has(index)}
                            onPress={() => toggleStep(index)}
                            size={24}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text
                            size="sm"
                            weight="medium"
                            style={{ color: colors.textSecondary, marginBottom: 4 }}
                          >
                            Step {index + 1}
                          </Text>
                          <Text
                            size="base"
                            style={{
                              color: checkedSteps.has(index) ? colors.textSecondary : colors.text,
                              textDecorationLine: checkedSteps.has(index) ? 'line-through' : 'none',
                            }}
                          >
                            {stepText}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    ) : (
                      <View key={index} style={[styles.stepItem, { borderBottomColor: colors.border }]}>
                        <View style={{ flex: 1 }}>
                          <Text
                            size="sm"
                            weight="medium"
                            style={{ color: colors.textSecondary, marginBottom: 4 }}
                          >
                            Step {index + 1}
                          </Text>
                          <Text
                            size="base"
                            style={{ color: colors.text }}
                          >
                            {stepText}
                          </Text>
                        </View>
                      </View>
                    )
                  ))}
                </View>
              )}

              <View style={{ height: 40 }} />
            </View>
          )}
        </Animated.ScrollView>

        {/* Cooking Stepper Sheet */}
        <CookingStepperSheet
          visible={isStepperVisible}
          onClose={() => setIsStepperVisible(false)}
          steps={stepTexts}
          ingredients={ingredientTexts}
          recipeTitle={titleText}
        />
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  headerImageContainer: {
    position: 'relative',
    overflow: 'hidden',
  },
  headerImage: {
    width: '100%',
    height: '100%',
  },
  gradientOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 100,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  closeButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  titleOverlay: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    paddingHorizontal: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  tab: {
    paddingVertical: 16,
    paddingHorizontal: 8,
    marginRight: 24,
  },
  commentBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  metadataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginBottom: 16,
    marginTop: 16,
  },
  metadataItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 20,
  },
  remixSection: {
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 16,
    borderRadius: recipeTokens.radius.md,
    borderWidth: 1,
  },
  promptSection: {
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 16,
    borderRadius: recipeTokens.radius.md,
    borderWidth: 1,
  },
  remixButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 16,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: recipeTokens.radius.md,
    borderWidth: 1,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  ingredientItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'transparent',
  },
  stepItem: {
    flexDirection: 'row',
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  stepNumber: {
    width: 32,
    alignItems: 'center',
    marginRight: 12,
  },
  startCookingContainer: {
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  startCookingButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: recipeTokens.radius.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
});