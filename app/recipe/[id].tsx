import { useState, useEffect } from 'react';
import { View, ScrollView, Image, TouchableOpacity, StyleSheet, Share, Alert, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Text, Button, Divider, Spinner, Input, TextArea, ComboBox, TagInput, type ComboBoxOption } from '@components/base';
import { CommentList, CommentInput, RemixModal } from '@components/recipe';
import { useTheme } from '@contexts';
import { useRecipeStore } from '@stores';
import { useAuthStore } from '@stores/authStore';
import { GeneratedRecipe, RECIPE_STYLES, DIETARY_TAGS } from '@services/recipeGeneration';
import { getRecipeById, likeRecipe, unlikeRecipe, saveRecipe, unsaveRecipe, deleteRecipe, publishRecipe, updateRecipe } from '@services/recipes';
import { getRecipeComments, createComment, deleteComment, getRecipeCommentCount } from '@services/comments';
import { safeArray, formatIngredientDisplay } from '@utils/index';
import type { CommentWithAuthor } from '@/types/database';
import { MEAL_TYPES, SPICE_LEVELS, COURSE_TYPES } from '@types/database';

type TabType = 'ingredients' | 'steps' | 'comments';

export default function RecipeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const router = useRouter();
  const { user } = useAuthStore();
  const { currentRecipe, generatedRecipes, isRecipeLiked, isRecipeInCookbook, toggleLikeRecipe, saveRecipeToCookbook, removeRecipeFromCookbook } = useRecipeStore();
  
  const [activeTab, setActiveTab] = useState<TabType>('ingredients');
  const [checkedIngredients, setCheckedIngredients] = useState<Set<number>>(new Set());
  const [checkedSteps, setCheckedSteps] = useState<Set<number>>(new Set());
  
  // Recipe state
  const [recipe, setRecipe] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [likeCount, setLikeCount] = useState(0);
  
  // Image retry state (Phase 2: Graceful Missing Info)
  const [imageRetryState, setImageRetryState] = useState<{
    loading: boolean;
    error: string | null;
    nextRetryTime: number | null;
  }>({
    loading: false,
    error: null,
    nextRetryTime: null,
  });
  
  // Comments state
  const [comments, setComments] = useState<CommentWithAuthor[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  
  // Remix modal state
  const [isRemixModalOpen, setIsRemixModalOpen] = useState(false);
  const [recipeToRemix, setRecipeToRemix] = useState<any>(null);
  const [commentCount, setCommentCount] = useState(0);

  // Edit mode state
  const [isEditMode, setIsEditMode] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCaption, setEditCaption] = useState('');
  const [editStyle, setEditStyle] = useState('');
  const [editDietaryTags, setEditDietaryTags] = useState<string[]>([]);
  const [editMealType, setEditMealType] = useState('');
  const [editSpiceLevel, setEditSpiceLevel] = useState('');
  const [editCourseType, setEditCourseType] = useState('');
  const [editCustomTags, setEditCustomTags] = useState<string[]>([]);
  const [isSavingEdits, setIsSavingEdits] = useState(false);
  const [showActionMenu, setShowActionMenu] = useState(false);

  // Load recipe from database or store
  useEffect(() => {
    loadRecipe();
  }, [id]);

  const loadRecipe = async () => {
    if (!id) {
      Alert.alert('oops!', 'recipe id not provided.', [
        { text: 'ok', onPress: () => router.back() }
      ]);
      return;
    }

    setIsLoading(true);

    // Check if it's from the store first
    if (id === 'current' && currentRecipe) {
      setRecipe(currentRecipe);
      setIsLoading(false);
      return;
    }

    // Check history
    const historyRecipe = generatedRecipes.find((r, i) => i.toString() === id);
    if (historyRecipe) {
      setRecipe(historyRecipe);
      setIsLoading(false);
      return;
    }

    // Otherwise, load from database
    try {
      const dbRecipe = await getRecipeById(id);
      if (dbRecipe) {
        // Map database recipe to expected format
        const mappedRecipe = {
          id: dbRecipe.id,
          user_id: dbRecipe.user_id,
          title: dbRecipe.title,
          description: dbRecipe.description,
          caption: dbRecipe.caption,
          imageUrl: dbRecipe.image_url,
          authorName: dbRecipe.author_display_name || dbRecipe.author_username,
          author: dbRecipe.author_username,
          authorAvatarUrl: dbRecipe.author_avatar_url,
          prepTime: dbRecipe.prep_time || 0,
          cookTime: dbRecipe.cook_time || 0,
          servings: dbRecipe.servings || 4,
          style: dbRecipe.style || '',
          dietaryTags: dbRecipe.dietary_tags || [],
          difficulty: dbRecipe.difficulty || 'medium',
          ingredients: dbRecipe.ingredients || [],
          steps: dbRecipe.steps || [],
          prompt: dbRecipe.prompt,
          mealType: dbRecipe.meal_type || '',
          spiceLevel: dbRecipe.spice_level || '',
          courseType: dbRecipe.course_type || '',
          customTags: dbRecipe.custom_tags || [],
          is_public: dbRecipe.is_public,
        };
        
        setRecipe(mappedRecipe);
        setLikeCount(dbRecipe.likes_count || 0);
      } else {
        Alert.alert('recipe not found', 'this recipe could not be loaded.', [
          { text: 'ok', onPress: () => router.back() }
        ]);
      }
    } catch (error) {
      console.error('Error loading recipe:', error);
      Alert.alert('oops!', 'couldn\'t load this recipe.', [
        { text: 'ok', onPress: () => router.back() }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  // Load comments when recipe is loaded
  useEffect(() => {
    if (recipe?.id) {
      loadComments();
    }
  }, [recipe?.id]);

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

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Spinner size="large" />
          <Text size="base" style={{ color: colors.textSecondary, marginTop: 16 }}>
            Loading recipe...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!recipe) {
    return null;
  }

  const isLiked = isRecipeLiked(recipe.id);
  const isSaved = isRecipeInCookbook(recipe.title);

  const handleBack = () => {
    router.back();
  };

  const handleShare = async () => {
    try {
      const { formatIngredientDisplay } = await import('@utils/validation');
      
      // Build rich share text with caption, ingredients, and metadata
      let shareText = `${recipe.title}\n`;
      
      if (recipe.caption) {
        shareText += `"${recipe.caption}"\n\n`;
      } else {
        shareText += '\n';
      }
      
      // Add metadata badges
      const metadata = [];
      if (recipe.mealType) metadata.push(`🍳 ${recipe.mealType}`);
      if (recipe.spiceLevel) metadata.push(`🌶️ ${recipe.spiceLevel}`);
      if (recipe.dietaryTags && recipe.dietaryTags.length > 0) {
        metadata.push(recipe.dietaryTags.join(', '));
      }
      if (metadata.length > 0) {
        shareText += `${metadata.join(' | ')}\n\n`;
      }
      
      // Add description if present
      if (recipe.description) {
        shareText += `${recipe.description}\n\n`;
      }
      
      // Add formatted ingredients
      if (recipe.ingredients && recipe.ingredients.length > 0) {
        shareText += 'Ingredients:\n';
        recipe.ingredients.forEach((ing: any) => {
          const formatted = formatIngredientDisplay(ing);
          shareText += `- ${formatted}\n`;
        });
        shareText += '\n';
      }
      
      // Add steps
      if (recipe.steps && recipe.steps.length > 0) {
        shareText += 'Steps:\n';
        recipe.steps.forEach((step: any, idx: number) => {
          const instruction = typeof step === 'string' ? step : step.instruction;
          shareText += `${idx + 1}. ${instruction}\n`;
        });
      }
      
      await Share.share({
        message: shareText,
        title: recipe.title,
      });
    } catch (error) {
      console.error('Share failed:', error);
    }
  };

  const handleLike = async () => {
    if (!user?.id) {
      Alert.alert('hey there!', 'please log in to like recipes');
      return;
    }

    const wasLiked = isLiked;
    
    // Optimistic update
    toggleLikeRecipe(recipe.id);
    setLikeCount(wasLiked ? likeCount - 1 : likeCount + 1);
    
    // Sync with database
    try {
      if (wasLiked) {
        await unlikeRecipe(recipe.id, user.id);
      } else {
        await likeRecipe(recipe.id, user.id);
      }
    } catch (error) {
      // Revert on error
      toggleLikeRecipe(recipe.id);
      setLikeCount(wasLiked ? likeCount + 1 : likeCount - 1);
      console.error('Error liking recipe:', error);
      Alert.alert('oops!', 'couldn\'t update that like. try again?');
    }
  };

  const handleSave = async () => {
    if (!user?.id) {
      Alert.alert('hey there!', 'please log in to save recipes');
      return;
    }

    const wasSaved = isSaved;
    
    // Optimistic update
    if (wasSaved) {
      removeRecipeFromCookbook(recipe.title);
    } else {
      saveRecipeToCookbook(recipe);
    }
    
    // Sync with database
    try {
      if (wasSaved) {
        await unsaveRecipe(recipe.id, user.id);
        Alert.alert('removed', 'recipe removed from your cookbook ✨');
      } else {
        await saveRecipe(recipe.id, user.id);
        Alert.alert('saved!', 'recipe saved to your cookbook 🎉');
      }
    } catch (error) {
      // Revert on error
      if (wasSaved) {
        saveRecipeToCookbook(recipe);
      } else {
        removeRecipeFromCookbook(recipe.title);
      }
      console.error('Error saving recipe:', error);
      Alert.alert('oops!', 'couldn\'t save that recipe. try again?');
    }
  };

  const handleRemix = () => {
    setRecipeToRemix(recipe);
    setIsRemixModalOpen(true);
  };

  const handleRemixSubmit = async (changes: string) => {
    if (!recipeToRemix) return;

    // Safely format ingredients and steps
    const ingredientsText = recipeToRemix.ingredients?.map((i: any) => 
      `${i.amount || ''} ${i.name || i.item || ''}`
    ).join(', ') || 'Not specified';
    
    const stepsText = recipeToRemix.steps?.map((s: any) => 
      s.instruction || s
    ).join('. ') || 'Not specified';

    // Build remix prompt with original recipe context
    const remixPrompt = `Create a new recipe based on "${recipeToRemix.title}" with these modifications: ${changes}. 

Original recipe details:
- Description: ${recipeToRemix.description || 'No description'}
- Style: ${recipeToRemix.style || recipeToRemix.cuisine || 'comfort'}
- Ingredients: ${ingredientsText}
- Steps: ${stepsText}

Generate a simple title following the pattern "Remixed [new item]" (e.g., "Remixed Gelato Sundae" for gelato version of sundae). Keep the same general structure but apply the requested changes.`;

    // Log telemetry
    const { logTelemetry } = await import('@utils/telemetry');
    logTelemetry('remix_started', { original_recipe_id: recipeToRemix.id });

    // Close modal
    setIsRemixModalOpen(false);

    // Generate recipe with remix linkage
    const { generateRecipeWithImage } = useRecipeStore.getState();
    try {
      await generateRecipeWithImage({
        prompt: remixPrompt,
        style: recipeToRemix.style || 'comfort',
        dietaryTags: recipeToRemix.dietary_tags || recipeToRemix.dietaryTags || [],
        servings: recipeToRemix.servings || 4,
        originalRecipeId: recipeToRemix.id,
      });
    } catch (error) {
      console.error('Remix generation failed:', error);
    }
  };

  const handleAuthorPress = () => {
    if (recipe.author && recipe.author !== 'you') {
      router.push(`/user/${recipe.author}`);
    }
  };

  const handleCreateComment = async (text: string) => {
    if (!recipe?.id) {
      Alert.alert('oops!', 'can\'t comment on this recipe.');
      return;
    }
    
    if (!user?.id) {
      Alert.alert('hey there!', 'please log in to comment.');
      return;
    }

    try {
      const { data, error } = await createComment(recipe.id, user.id, text);
      if (error) {
        Alert.alert('oops!', 'couldn\'t post that comment. try again?');
      } else {
        // Refresh comments after creating
        await loadComments();
      }
    } catch (error) {
      console.error('Failed to create comment:', error);
      Alert.alert('oops!', 'couldn\'t post that comment. try again?');
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!user?.id) return;

    try {
      const { success, error } = await deleteComment(commentId, user.id);
      if (error || !success) {
        throw new Error('Failed to delete');
      }
      // Refresh comments after deleting
      await loadComments();
    } catch (error) {
      console.error('Failed to delete comment:', error);
      throw error;
    }
  };

  const toggleIngredient = (index: number) => {
    const newChecked = new Set(checkedIngredients);
    if (newChecked.has(index)) {
      newChecked.delete(index);
    } else {
      newChecked.add(index);
    }
    setCheckedIngredients(newChecked);
  };

  const toggleStep = (index: number) => {
    const newChecked = new Set(checkedSteps);
    if (newChecked.has(index)) {
      newChecked.delete(index);
    } else {
      newChecked.add(index);
    }
    setCheckedSteps(newChecked);
  };

  const handleStartCooking = () => {
    Alert.alert('coming soon!', 'cooking mode will be available soon! 🍳');
  };

  const handlePost = async () => {
    if (!recipe?.id) {
      Alert.alert('oops!', 'can\'t post this recipe.');
      return;
    }

    if (!user?.id || recipe.user_id !== user.id) {
      Alert.alert('oops!', 'only the recipe owner can post it.');
      return;
    }

    try {
      const { logTelemetry } = await import('@utils/telemetry');
      logTelemetry('post_clicked', { recipe_id: recipe.id });

      const success = await publishRecipe(recipe.id);
      
      if (success) {
        Alert.alert('posted!', 'your recipe is now visible on your feed! 🎉');
        logTelemetry('post_succeeded', { recipe_id: recipe.id });
        
        // Reload recipe to reflect is_public = true
        await loadRecipe();
        
        // Navigate back after successful post
        setTimeout(() => router.back(), 1000);
      } else {
        Alert.alert('oops!', 'couldn\'t post that recipe. try again?');
        logTelemetry('post_failed', { recipe_id: recipe.id, error: 'publishRecipe returned false' });
      }
    } catch (error) {
      console.error('Error posting recipe:', error);
      Alert.alert('oops!', 'couldn\'t post that recipe. try again?');
      const { logTelemetry } = await import('@utils/telemetry');
      logTelemetry('post_failed', { 
        recipe_id: recipe.id, 
        error: error instanceof Error ? error.message : String(error) 
      });
    }
  };

  const handleEdit = () => {
    // Initialize edit state with current recipe values
    setEditTitle(recipe.title || '');
    setEditDescription(recipe.description || '');
    setEditCaption(recipe.caption || '');
    setEditStyle(recipe.style || '');
    setEditDietaryTags(recipe.dietaryTags || []);
    setEditMealType(recipe.mealType || '');
    setEditSpiceLevel(recipe.spiceLevel || '');
    setEditCourseType(recipe.courseType || '');
    setEditCustomTags(recipe.customTags || []);
    setIsEditMode(true);
  };

  const handleCancelEdit = () => {
    setIsEditMode(false);
  };

  const handleSaveEdit = async () => {
    if (!recipe?.id || !user?.id) return;

    // Validation
    if (!editTitle.trim()) {
      Alert.alert('missing title', 'please enter a title for your recipe.');
      return;
    }

    setIsSavingEdits(true);
    try {
      const updates = {
        title: editTitle.trim(),
        description: editDescription.trim() || null,
        caption: editCaption.trim() || null,
        style: editStyle || null,
        dietary_tags: editDietaryTags,
        meal_type: editMealType || null,
        spice_level: editSpiceLevel || null,
        course_type: editCourseType || null,
        custom_tags: editCustomTags,
      };

      const updatedRecipe = await updateRecipe(recipe.id, updates);

      if (updatedRecipe) {
        // Update local recipe state
        setRecipe({
          ...recipe,
          title: editTitle.trim(),
          description: editDescription.trim(),
          caption: editCaption.trim(),
          style: editStyle,
          dietaryTags: editDietaryTags,
          mealType: editMealType,
          spiceLevel: editSpiceLevel,
          courseType: editCourseType,
          customTags: editCustomTags,
        });
        
        setIsEditMode(false);
        Alert.alert('success!', 'recipe updated successfully! ✨');
      } else {
        throw new Error('Failed to update recipe');
      }
    } catch (error) {
      console.error('Error updating recipe:', error);
      Alert.alert('oops!', 'couldn\'t update that recipe. try again?');
    } finally {
      setIsSavingEdits(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'delete this recipe?',
      'are you sure you want to delete this recipe? this action cannot be undone.',
      [
        { text: 'cancel', style: 'cancel' },
        {
          text: 'delete',
          style: 'destructive',
          onPress: async () => {
            if (!recipe?.id) {
              Alert.alert('oops!', 'can\'t delete this recipe.');
              return;
            }

            try {
              const success = await deleteRecipe(recipe.id);
              if (success) {
                Alert.alert('deleted', 'recipe deleted successfully ✨');
                router.back();
              } else {
                Alert.alert('oops!', 'couldn\'t delete that recipe. try again?');
              }
            } catch (error) {
              console.error('Error deleting recipe:', error);
              Alert.alert('oops!', 'couldn\'t delete that recipe. try again?');
            }
          },
        },
      ]
    );
  };

  // Phase 2: Handle image retry
  const handleRetryImage = async () => {
    if (!recipe?.id || !user?.id) {
      Alert.alert('oops!', 'can\'t retry image generation.');
      return;
    }

    const startTime = Date.now();
    setImageRetryState({ loading: true, error: null, nextRetryTime: null });

    try {
      const { logImageRetryClicked, logImageRetrySuccess, logImageRetryFailed } = await import('@utils');
      const { regenerateRecipeImage } = await import('@services/recipeGeneration');

      // Log retry click
      logImageRetryClicked(recipe.id, 'user_initiated');

      // Attempt to regenerate image
      const result = await regenerateRecipeImage(recipe.id, recipe, user.id);

      if (result.success && result.imageUrl) {
        // Success - update recipe with new image
        setRecipe({ ...recipe, imageUrl: result.imageUrl });
        setImageRetryState({ loading: false, error: null, nextRetryTime: null });
        Alert.alert('success!', 'recipe image generated successfully! 🎉');
        
        // Log success
        const latency = Date.now() - startTime;
        logImageRetrySuccess(recipe.id, latency);
      } else if (result.skipped) {
        // Quota or cooldown - show message
        setImageRetryState({
          loading: false,
          error: result.error || 'Image generation temporarily unavailable',
          nextRetryTime: result.nextRetryTime || null,
        });
        
        // Log failure
        const latency = Date.now() - startTime;
        logImageRetryFailed(recipe.id, result.reason || 'skipped', latency);
      } else {
        // API error - show retry option
        setImageRetryState({
          loading: false,
          error: result.error || 'Failed to generate image',
          nextRetryTime: null,
        });
        Alert.alert('oops!', result.error || 'couldn\'t generate that image. try again?');
        
        // Log failure
        const latency = Date.now() - startTime;
        logImageRetryFailed(recipe.id, result.error || 'unknown', latency);
      }
    } catch (error) {
      console.error('Image retry error:', error);
      setImageRetryState({
        loading: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        nextRetryTime: null,
      });
      Alert.alert('oops!', 'couldn\'t retry image generation. try again later?');
      
      // Log failure
      const latency = Date.now() - startTime;
      const { logImageRetryFailed } = await import('@utils');
      logImageRetryFailed(recipe.id, error instanceof Error ? error.message : 'unknown', latency);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView style={styles.scrollView}>
        {/* Image - Edge-to-edge within ScrollView */}
        <View style={styles.imageContainer}>
          {recipe.imageUrl ? (
            <Image 
              source={{ uri: recipe.imageUrl }} 
              style={styles.image}
              resizeMode="cover"
            onError={(error) => {
              console.error('[RecipeDetail] Image loading error:', error.nativeEvent.error);
              // Check if it's an expired signed URL (both US and EU domains)
              if ((recipe.imageUrl.includes('delivery-eu4.bfl.ai') || recipe.imageUrl.includes('delivery-us1.bfl.ai')) && recipe.imageUrl.includes('se=')) {
                console.log('[RecipeDetail] Detected expired Flux signed URL, showing placeholder');
                setImageRetryState({
                  loading: false,
                  error: 'Image URL has expired',
                  nextRetryTime: null
                });
              }
            }}
            onLoad={() => {
              setImageRetryState({
                loading: false,
                error: null,
                nextRetryTime: null
              });
            }}
          />
        ) : (
          <View style={[styles.imagePlaceholder, { backgroundColor: colors.backgroundSecondary }]}>
            <Ionicons name="image-outline" size={48} color={colors.textTertiary} />
            
            {/* Show specific message for expired URLs */}
            {imageRetryState.error === 'Image URL has expired' ? (
              <View style={{ marginTop: 16, alignItems: 'center', paddingHorizontal: 32 }}>
                <Text size="sm" style={{ color: colors.textSecondary, textAlign: 'center' }}>
                  Image has expired and is no longer available
                </Text>
              </View>
            ) : (
              /* Contextual banner based on image failure reason */
              recipe.user_id === user?.id ? (
              // For recipe owner: show retry option
              <>
                {imageRetryState.nextRetryTime && imageRetryState.nextRetryTime > Date.now() ? (
                  // Quota cooldown active
                  <View style={{ marginTop: 16, alignItems: 'center', paddingHorizontal: 32 }}>
                    <Text size="sm" style={{ color: colors.textSecondary, textAlign: 'center' }}>
                      Image generation paused – auto-retry in{' '}
                      {Math.ceil((imageRetryState.nextRetryTime - Date.now()) / 60000)} mins
                    </Text>
                  </View>
                ) : imageRetryState.loading ? (
                  // Retry in progress
                  <View style={{ marginTop: 16, alignItems: 'center' }}>
                    <Spinner size="small" />
                    <Text size="sm" style={{ color: colors.textSecondary, marginTop: 8 }}>
                      Generating image...
                    </Text>
                  </View>
                ) : (
                  // Show retry button
                  <View style={{ marginTop: 16, alignItems: 'center', paddingHorizontal: 32 }}>
                    <Text size="sm" style={{ 
                      color: colors.textTertiary, 
                      textAlign: 'center',
                      marginBottom: 12,
                    }}>
                      {imageRetryState.error || 'Image generation failed'}
                    </Text>
                    <TouchableOpacity
                      style={[styles.retryButton, { 
                        backgroundColor: colors.accentPrimary,
                        opacity: imageRetryState.loading ? 0.6 : 1,
                      }]}
                      onPress={handleRetryImage}
                      disabled={imageRetryState.loading}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="refresh" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                      <Text size="sm" weight="semibold" style={{ color: '#FFFFFF' }}>
                        Retry Now
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </>
            ) : (
              // For other users: just show placeholder message
              <Text size="sm" style={{ 
                color: colors.textTertiary, 
                marginTop: 12,
                textAlign: 'center',
                paddingHorizontal: 32,
              }}>
                No image available
              </Text>
            )
            )}
          </View>
        )}
        
        {/* Back Button - Overlay on Image */}
        <TouchableOpacity 
          style={[styles.backButton, { backgroundColor: colors.background }]}
          onPress={handleBack}
          activeOpacity={0.8}
        >
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </TouchableOpacity>

        {/* Action Menu Button (only for recipe owner) */}
        {user && recipe?.user_id && user.id === recipe.user_id && (
          <TouchableOpacity 
            style={[styles.actionMenuButton, { backgroundColor: colors.background }]}
            onPress={() => setShowActionMenu(true)}
            activeOpacity={0.8}
          >
            <Ionicons name="ellipsis-vertical" size={20} color={colors.text} />
          </TouchableOpacity>
        )}
        </View>

        {/* Content with padding */}
        <View style={styles.content}>
          {/* Title & Description */}
          <View style={styles.header}>
          <Text size="xxl" weight="bold" style={{ color: colors.text, marginBottom: 8 }}>
            {recipe.title.toLowerCase()}
          </Text>
          {recipe.caption && (
            <Text size="sm" style={{ color: colors.textSecondary, fontStyle: 'italic', marginBottom: 8 }}>
              "{recipe.caption}"
            </Text>
          )}
          <Text size="base" style={{ color: colors.textSecondary, marginBottom: 16 }}>
            {recipe.description}
          </Text>
          
          {/* Author Info - Clickable */}
          {recipe.author && recipe.author !== 'you' && (
            <TouchableOpacity
              onPress={handleAuthorPress}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                marginTop: 8,
                marginBottom: 8,
              }}
              activeOpacity={0.7}
            >
              <View style={{ 
                width: 32, 
                height: 32, 
                borderRadius: 16, 
                backgroundColor: colors.backgroundSecondary,
                marginRight: 8,
                overflow: 'hidden',
              }}>
                {recipe.authorAvatarUrl ? (
                  <Image 
                    source={{ uri: recipe.authorAvatarUrl }} 
                    style={{ width: '100%', height: '100%' }} 
                    resizeMode="cover"
                  />
                ) : (
                  <View style={{ 
                    flex: 1, 
                    justifyContent: 'center', 
                    alignItems: 'center',
                  }}>
                    <Text size="sm" weight="semibold" style={{ color: colors.textSecondary }}>
                      {recipe.authorName?.[0]?.toUpperCase() || '?'}
                    </Text>
                  </View>
                )}
              </View>
              <Text size="sm" weight="medium" style={{ color: colors.text }}>
                by {recipe.authorName}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Metadata Row */}
        <View style={styles.metadataRow}>
          <View style={styles.metadataItem}>
            <Ionicons name="time-outline" size={20} color={colors.accentPrimary} />
            <Text size="sm" style={{ color: colors.text, marginLeft: 4 }}>
              Prep: {recipe.prepTime}m
            </Text>
          </View>
          <View style={styles.metadataItem}>
            <Ionicons name="flame-outline" size={20} color={colors.accentPrimary} />
            <Text size="sm" style={{ color: colors.text, marginLeft: 4 }}>
              Cook: {recipe.cookTime}m
            </Text>
          </View>
          <View style={styles.metadataItem}>
            <Ionicons name="people-outline" size={20} color={colors.accentPrimary} />
            <Text size="sm" style={{ color: colors.text, marginLeft: 4 }}>
              {recipe.servings} servings
            </Text>
          </View>
        </View>


        <Divider style={{ marginVertical: 16 }} />

        {/* Action Bar */}
        <View style={styles.actionBar}>
          <TouchableOpacity 
            style={styles.actionButton}
            onPress={handleLike}
            activeOpacity={0.7}
          >
            <Ionicons 
              name={isLiked ? "heart" : "heart-outline"} 
              size={24} 
              color={isLiked ? colors.error : colors.text} 
            />
            <Text size="sm" style={{ color: colors.text, marginTop: 4 }}>
              {likeCount}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.actionButton}
            onPress={handleSave}
            activeOpacity={0.7}
          >
            <Ionicons 
              name={isSaved ? "bookmark" : "bookmark-outline"} 
              size={24} 
              color={isSaved ? colors.accentPrimary : colors.text} 
            />
          </TouchableOpacity>

        </View>

        <Divider style={{ marginVertical: 16 }} />

        {/* Tabs */}
        <View style={styles.tabs}>
          <TouchableOpacity
            style={[
              styles.tab,
              activeTab === 'ingredients' && { borderBottomColor: colors.accentPrimary, borderBottomWidth: 2 }
            ]}
            onPress={() => setActiveTab('ingredients')}
            activeOpacity={0.7}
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
            activeOpacity={0.7}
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
            activeOpacity={0.7}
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
                  <Text size="xs" weight="semibold" style={{ color: '#FFFFFF' }}>
                    {commentCount}
                  </Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
        </View>

        {/* Tab Content */}
        <View style={styles.tabContent}>
          {activeTab === 'ingredients' && (
            <View>
              {safeArray(recipe.ingredients).length === 0 ? (
                <Text size="base" style={{ color: colors.textSecondary, textAlign: 'center', marginVertical: 24 }}>
                  No ingredients listed
                </Text>
              ) : (
                safeArray(recipe.ingredients).map((ingredient, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.ingredientItem}
                    onPress={() => toggleIngredient(index)}
                    activeOpacity={0.7}
                  >
                    <Ionicons
                      name={checkedIngredients.has(index) ? "checkbox" : "square-outline"}
                      size={24}
                      color={checkedIngredients.has(index) ? colors.accentPrimary : colors.textSecondary}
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
                      {formatIngredientDisplay(ingredient)}
                    </Text>
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}

          {activeTab === 'steps' && (
            <View>
              {safeArray(recipe.steps).length === 0 ? (
                <Text size="base" style={{ color: colors.textSecondary, textAlign: 'center', marginVertical: 24 }}>
                  No steps listed
                </Text>
              ) : (
                safeArray(recipe.steps).map((step, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.stepItem}
                    onPress={() => toggleStep(index)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.stepNumber}>
                      <Ionicons
                        name={checkedSteps.has(index) ? "checkbox" : "square-outline"}
                        size={24}
                        color={checkedSteps.has(index) ? colors.accentPrimary : colors.textSecondary}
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
                        {typeof step === 'string' ? step : step?.instruction || step?.step || 'Step instruction'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}

          {activeTab === 'comments' && (
            <View style={styles.commentsContainer}>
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
          )}
        </View>

        {/* Bottom Actions */}
        <View style={styles.bottomActions}>
          {user && recipe?.user_id === user.id && !recipe.is_public ? (
            // Show "Post to Feed" button for owner's draft recipes
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onPress={handlePost}
              style={{ marginVertical: 16 }}
              accessibilityLabel="Post recipe to feed"
            >
              Post to Feed
            </Button>
          ) : (
            // Show "Start Cooking" for all other recipes
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onPress={handleStartCooking}
              style={{ marginVertical: 16 }}
              accessibilityLabel="Start cooking mode"
            >
              Start Cooking
            </Button>
          )}
        </View>

          {/* Bottom padding for scroll */}
          <View style={{ height: 32 }} />
        </View>
      </ScrollView>

      {/* Edit Modal */}
      <Modal
        visible={isEditMode}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={handleCancelEdit}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={handleCancelEdit}>
              <Text size="base" weight="medium" style={{ color: colors.textSecondary }}>
                Cancel
              </Text>
            </TouchableOpacity>
            <Text size="lg" weight="semibold" style={{ color: colors.text }}>
              Edit Recipe
            </Text>
            <TouchableOpacity onPress={handleSaveEdit} disabled={isSavingEdits}>
              <Text size="base" weight="semibold" style={{ color: isSavingEdits ? colors.textSecondary : colors.accentPrimary }}>
                {isSavingEdits ? 'Saving...' : 'Save'}
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20 }}>
            {/* Title */}
            <View style={{ marginBottom: 16 }}>
              <Text size="sm" weight="medium" style={{ color: colors.text, marginBottom: 8 }}>
                Title *
              </Text>
              <Input
                value={editTitle}
                onChangeText={setEditTitle}
                placeholder="Recipe title"
                maxLength={200}
              />
            </View>

            {/* Description */}
            <View style={{ marginBottom: 16 }}>
              <Text size="sm" weight="medium" style={{ color: colors.text, marginBottom: 8 }}>
                Description
              </Text>
              <TextArea
                value={editDescription}
                onChangeText={setEditDescription}
                placeholder="Describe your recipe"
                maxLength={500}
              />
            </View>

            {/* Caption */}
            <View style={{ marginBottom: 16 }}>
              <Text size="sm" weight="medium" style={{ color: colors.text, marginBottom: 8 }}>
                Caption (Optional)
              </Text>
              <Input
                value={editCaption}
                onChangeText={setEditCaption}
                placeholder="Add a short caption"
                maxLength={200}
              />
            </View>

            {/* Style ComboBox */}
            <View style={{ marginBottom: 16 }}>
              <ComboBox
                label="Cuisine Style"
                value={editStyle}
                onChange={setEditStyle}
                presets={RECIPE_STYLES.map(s => ({ id: s.id, name: s.name, description: s.description }))}
                placeholder="Select cuisine style"
              />
            </View>

            {/* Meal Type ComboBox */}
            <View style={{ marginBottom: 16 }}>
              <ComboBox
                label="Meal Type (Optional)"
                value={editMealType}
                onChange={setEditMealType}
                presets={MEAL_TYPES.map(m => ({ id: m, name: m.charAt(0).toUpperCase() + m.slice(1) }))}
                placeholder="Select meal type"
              />
            </View>

            {/* Spice Level ComboBox */}
            <View style={{ marginBottom: 16 }}>
              <ComboBox
                label="Spice Level (Optional)"
                value={editSpiceLevel}
                onChange={setEditSpiceLevel}
                presets={SPICE_LEVELS.map(s => ({ id: s, name: s.charAt(0).toUpperCase() + s.slice(1) }))}
                placeholder="Select spice level"
              />
            </View>

            {/* Course Type ComboBox */}
            <View style={{ marginBottom: 16 }}>
              <ComboBox
                label="Course Type (Optional)"
                value={editCourseType}
                onChange={setEditCourseType}
                presets={COURSE_TYPES.map(c => ({ id: c, name: c.charAt(0).toUpperCase() + c.slice(1) }))}
                placeholder="Select course type"
              />
            </View>

            {/* Dietary Tags */}
            <View style={{ marginBottom: 16 }}>
              <Text size="sm" weight="medium" style={{ color: colors.text, marginBottom: 8 }}>
                Dietary Tags
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {DIETARY_TAGS.map(tag => (
                  <TouchableOpacity
                    key={tag.id}
                    style={[
                      styles.dietaryTag,
                      {
                        backgroundColor: editDietaryTags.includes(tag.id) ? colors.accentPrimary : colors.backgroundSecondary,
                        borderColor: editDietaryTags.includes(tag.id) ? colors.accentPrimary : colors.border,
                      }
                    ]}
                    onPress={() => {
                      if (editDietaryTags.includes(tag.id)) {
                        setEditDietaryTags(editDietaryTags.filter(t => t !== tag.id));
                      } else {
                        setEditDietaryTags([...editDietaryTags, tag.id]);
                      }
                    }}
                  >
                    <Text 
                      size="sm" 
                      style={{ 
                        color: editDietaryTags.includes(tag.id) ? colors.background : colors.text 
                      }}
                    >
                      {tag.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Custom Tags */}
            <View style={{ marginBottom: 16 }}>
              <TagInput
                label="Custom Tags (Optional)"
                tags={editCustomTags}
                onChange={setEditCustomTags}
                maxTags={10}
                maxLength={50}
                placeholder="Add a custom tag"
              />
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Action Menu Modal */}
      <Modal
        visible={showActionMenu}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowActionMenu(false)}
      >
        <TouchableOpacity 
          style={styles.actionMenuOverlay}
          activeOpacity={1}
          onPress={() => setShowActionMenu(false)}
        >
          <View style={[styles.actionMenu, { backgroundColor: colors.background }]}>
            <TouchableOpacity 
              style={styles.actionMenuItem}
              onPress={() => {
                setShowActionMenu(false);
                handleEdit();
              }}
            >
              <Ionicons name="create-outline" size={20} color={colors.accentPrimary} />
              <Text size="base" style={{ color: colors.text, marginLeft: 12 }}>
                Edit Recipe
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.actionMenuItem}
              onPress={() => {
                setShowActionMenu(false);
                handleRemix();
              }}
            >
              <Ionicons name="git-branch-outline" size={20} color={colors.text} />
              <Text size="base" style={{ color: colors.text, marginLeft: 12 }}>
                Remix Recipe
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.actionMenuItem}
              onPress={() => {
                setShowActionMenu(false);
                handleShare();
              }}
            >
              <Ionicons name="share-outline" size={20} color={colors.text} />
              <Text size="base" style={{ color: colors.text, marginLeft: 12 }}>
                Share Recipe
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.actionMenuItem}
              onPress={() => {
                setShowActionMenu(false);
                handleDelete();
              }}
            >
              <Ionicons name="trash-outline" size={20} color={colors.error} />
              <Text size="base" style={{ color: colors.error, marginLeft: 12 }}>
                Delete Recipe
              </Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Remix Modal */}
      <RemixModal
        visible={isRemixModalOpen}
        onClose={() => setIsRemixModalOpen(false)}
        onSubmit={handleRemixSubmit}
        recipe={recipeToRemix}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
    aspectRatio: 1,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButton: {
    position: 'absolute',
    top: 12,
    left: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  actionMenuButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  actionMenuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingTop: 56,
    paddingRight: 12,
  },
  actionMenu: {
    borderRadius: 12,
    paddingVertical: 8,
    minWidth: 200,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 8,
  },
  actionMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 24,
  },
  header: {
    paddingTop: 24,
  },
  metadataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  metadataItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 20,
  },
  dietaryTag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  actionBar: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 40,
    paddingVertical: 4,
  },
  actionButton: {
    alignItems: 'center',
    padding: 6,
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E4E2',
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
  },
  tabContent: {
    paddingTop: 16,
  },
  ingredientItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  stepItem: {
    flexDirection: 'row',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E4E2',
  },
  stepNumber: {
    marginRight: 12,
  },
  commentsContainer: {
    flex: 1,
  },
  commentBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomActions: {
    marginTop: 32,
    marginBottom: 16,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
});

