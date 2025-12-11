import { useState, useCallback, useEffect, useRef } from 'react';
import { View, ScrollView, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Spinner } from '@components/base';
import { CommentsModal, ReviewsModal } from '@components/recipe';
import { RecipeHeader, RecipeInfo, RecipeMetadata, RecipeDetailTabs, RecipeDetailActions } from '@components/recipe-detail';
import { useTheme } from '@contexts';
import { useRecipeStore, useAuthStore } from '@stores';
import { useRecipeDetail, useRealtimeComments } from '@hooks';

import { getRecipeComments, createComment, deleteComment } from '@services/comments';
import { updateRecipe, publishRecipe, deleteRecipe, getForkSource } from '@services/recipes';

import { CookingStepperSheet } from '@components/recipe';
import { safeArray } from '@utils/recipe/transform';
import { selectHeroImageUrl } from '@utils/recipe/imageSelector';
import { formatIngredientDisplay } from '@utils';

export default function RecipeDetailScreen() {
  const { id, commentId, openComments, openStepper } = useLocalSearchParams<{ id: string; commentId?: string; openComments?: string; openStepper?: string }>();
  const { colors } = useTheme();
  const router = useRouter();
  const { user } = useAuthStore();

  // Use recipe detail hook
  const { recipe, isLoading, loadRecipe } = useRecipeDetail(id);

  // Store helpers for generation tracking
  const { isGenerating, currentRecipe } = useRecipeStore();

  // Store selectors for cooking session management
  const sessionStatus = useRecipeStore((s) => s.sessionStatus);
  const activeRecipeSessionId = useRecipeStore((s) => s.recipeId);
  const activeRecipeDbId = useRecipeStore((s) => s.recipeDbId);
  const saveRecipeToCookbook = useRecipeStore((s) => s.saveRecipeToCookbook);
  const isRecipeInCookbook = useRecipeStore((s) => s.isRecipeInCookbook);

  // Local state
  const [comments, setComments] = useState<any[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [isStepperVisible, setIsStepperVisible] = useState(false);
  const [showCommentsModal, setShowCommentsModal] = useState(openComments === 'true');
  const [showReviewsModal, setShowReviewsModal] = useState(false);

  // Fork generation tracking
  const [wasGeneratingFork, setWasGeneratingFork] = useState(false);
  const [isFork, setIsFork] = useState(false);

  // Track if we've already opened comments from query param to prevent infinite loop
  const hasOpenedFromQueryParam = useRef(false);
  // Track if we've already auto-shown the stepper to prevent multiple triggers
  const hasAutoShownStepper = useRef(false);
  
  // Reset the refs when recipe ID changes
  useEffect(() => {
    hasOpenedFromQueryParam.current = false;
    hasAutoShownStepper.current = false;
  }, [recipe?.id]);

  const loadComments = useCallback(async () => {
    if (!recipe?.id) return;
    setIsLoadingComments(true);
    try {
      const { data } = await getRecipeComments(recipe.id, 50, 0);
      setComments(data || []);
    } catch (error) {
      console.error('Failed to load comments:', error);
    } finally {
      setIsLoadingComments(false);
    }
  }, [recipe?.id]);

  // Set up realtime comments subscription when modal is open
  useRealtimeComments({
    recipeId: recipe?.id,
    onRefresh: loadComments,
    enabled: showCommentsModal,
  });

  // Load comments when modal should be open from query param (only once)
  useEffect(() => {
    if (openComments === 'true' && recipe?.id && !showCommentsModal && !hasOpenedFromQueryParam.current) {
      hasOpenedFromQueryParam.current = true;
      loadComments();
      setShowCommentsModal(true);
    }
  }, [openComments, recipe?.id, showCommentsModal, loadComments]);

  // Open comments modal if commentId is provided in query params
  useEffect(() => {
    if (commentId && recipe?.id && !showCommentsModal) {
      loadComments();
      setShowCommentsModal(true);
    }
  }, [commentId, recipe?.id, showCommentsModal, loadComments]);

  // Watch for fork generation completion
  useEffect(() => {
    if (wasGeneratingFork && !isGenerating && currentRecipe) {
      setWasGeneratingFork(false);
      router.push('/(tabs)/cookbook?tab=drafts');
    }
  }, [isGenerating, currentRecipe, wasGeneratingFork, router]);

  // Check if recipe is a fork
  useEffect(() => {
    const checkIfFork = async () => {
      if (recipe?.id) {
        try {
          const forkSource = await getForkSource(recipe.id);
          setIsFork(!!forkSource);
        } catch (error) {
          console.error('Error checking if recipe is fork:', error);
          setIsFork(false);
        }
      }
    };
    checkIfFork();
  }, [recipe?.id]);

  // Automatically show stepper if openStepper query param is present or if there's an active cooking session
  useEffect(() => {
    // Only check if recipe is loaded and not currently loading, and we haven't already shown it
    if (isLoading || !recipe?.id || hasAutoShownStepper.current) return;

    // Check if openStepper query param is present (from Resume Cooking banner)
    const shouldOpenFromQuery = openStepper === 'true';
    
    // Also check if there's an active session matching this recipe
    const recipeLocalId = (recipe as any)?.localId as string | undefined;
    const routeId = typeof id === 'string' ? id : undefined;
    const sessionRecipeId = recipe.id ?? recipeLocalId ?? routeId;
    const recipeDbId = typeof recipe.id === 'string' ? recipe.id : undefined;

    const sessionMatches =
      sessionStatus === 'active' &&
      sessionRecipeId &&
      (activeRecipeSessionId === routeId ||
        activeRecipeSessionId === sessionRecipeId ||
        activeRecipeSessionId === recipe.id ||
        activeRecipeDbId === recipeDbId ||
        activeRecipeDbId === sessionRecipeId);

    if (shouldOpenFromQuery || sessionMatches) {
      // Automatically show the stepper when navigating to a recipe with an active session
      hasAutoShownStepper.current = true;
      setIsStepperVisible(true);
    }
  }, [recipe?.id, sessionStatus, activeRecipeSessionId, activeRecipeDbId, id, isLoading, openStepper]);


  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Spinner size="large" />
        </View>
      </SafeAreaView>
    );
  }

  if (!recipe) return null;

  const isOwner = user?.id === recipe.user_id;
  const heroImage = selectHeroImageUrl(recipe);

  const handleBack = () => {
    // If viewing a finished recipe from generation, navigate to cookbook drafts instead of going back
    if (id === 'current' && !isGenerating && currentRecipe) {
      router.replace('/(tabs)/cookbook?tab=drafts');
      return;
    }

    // If this is a fork and user is the owner, navigate to cookbook drafts
    if (isFork && isOwner) {
      router.push('/(tabs)/cookbook?tab=drafts');
    } else {
      router.back();
    }
  };


  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView style={styles.scrollView}>
        {/* Recipe Header - Image + back button */}
        <RecipeHeader
          imageUrl={heroImage}
          onBackPress={handleBack}
        />

        {/* Recipe Info - Title, description, author */}
        <RecipeInfo
          title={recipe.title}
          caption={recipe.caption}
          description={recipe.description}
          prompt={recipe.prompt}
          author={{
            username: recipe.author,
            display_name: recipe.authorName,
            avatar_url: recipe.authorAvatarUrl,
          }}
          onAuthorPress={() => router.push(`/user/${recipe.author}`)}
        />

        {/* Metadata - Times, servings */}
        <RecipeMetadata
          prepTime={recipe.prepTime}
          cookTime={recipe.cookTime}
          servings={recipe.servings}
        />


        {/* Recipe Detail Tabs */}
        <RecipeDetailTabs
          recipe={recipe}
          onOpenComments={() => setShowCommentsModal(true)}
          onOpenReviews={() => setShowReviewsModal(true)}
          onLoadComments={loadComments}
        />

        <RecipeDetailActions
          recipe={recipe}
          isOwner={isOwner}
          onPost={async () => {
    if (!isOwner || !recipe.id) return;
    try {
      const success = await publishRecipe(recipe.id);
      if (success) {
        Alert.alert('posted!', 'your recipe is now visible on your feed! 🎉');
        await loadRecipe();
        setTimeout(() => router.back(), 1000);
      } else {
        Alert.alert('oops!', 'couldn\'t post that recipe. try again?');
      }
    } catch (error) {
      console.error('Error posting recipe:', error);
      Alert.alert('oops!', 'couldn\'t post that recipe. try again?');
    }
          }}
          onSaveEdit={async (updates) => {
            await updateRecipe(recipe.id, updates);
            await loadRecipe();
          }}
          onDelete={() => {
    Alert.alert('delete this recipe?', 'are you sure? this cannot be undone.', [
      { text: 'cancel', style: 'cancel' },
      {
        text: 'delete',
        style: 'destructive',
        onPress: async () => {
          const success = await deleteRecipe(recipe.id);
          if (success) {
            Alert.alert('deleted', 'recipe deleted successfully ✨');
            router.back();
          } else {
            Alert.alert('oops!', 'couldn\'t delete that recipe. try again?');
          }
        },
      },
    ]);
          }}
          onStartCooking={() => {
    const recipeLocalId = (recipe as any)?.localId as string | undefined;
    const routeId = typeof id === 'string' ? id : undefined;
    const sessionRecipeId = recipe.id ?? recipeLocalId ?? routeId;
    if (!sessionRecipeId) {
      console.warn('[CookingMode] Unable to start session: missing recipe identifier');
      return;
    }

    const recipeDbId = typeof recipe.id === 'string' ? recipe.id : undefined;
    console.log('[CookingMode] Start cooking pressed', {
      recipeId: sessionRecipeId,
      recipeTitle: recipe.title,
      fromRecipeDetail: true,
    });

    const cookbookKey = recipeDbId ?? recipeLocalId ?? sessionRecipeId;
    const alreadySaved = cookbookKey ? isRecipeInCookbook(cookbookKey) : false;
    if (!alreadySaved) {
      saveRecipeToCookbook(recipe, cookbookKey);
      if (user?.id && recipeDbId) {
        import('@services/recipes').then(({ saveRecipe }) => {
          saveRecipe(recipeDbId, user.id).catch((error) => {
            console.error('Failed to add recipe to cooking list before starting session:', error);
          });
        });
        console.log('[CookingMode] Auto-added recipe to cooking list', {
          recipeId: sessionRecipeId,
          userId: user.id,
        });
      }
    }

    // Check if there's already an active session for this recipe
    if (sessionStatus === 'active' && activeRecipeSessionId === sessionRecipeId) {
      // Session already exists - just show the stepper
      setIsStepperVisible(true);
      return;
    }

    // No active session or different recipe - create new session
    const cookingSteps = safeArray(recipe.steps).map((step: any, index: number) => ({
      id: `step_${index}`,
      text: typeof step === 'string' ? step : step?.instruction || 'Step',
      status: 'pending' as const,
    }));

    const cookingIngredients = safeArray(recipe.ingredients).map((ingredient: any) => {
      if (typeof ingredient === 'string') {
        return ingredient;
      }
      return formatIngredientDisplay(ingredient);
    });

    // Initialize cooking session
    const { startCooking } = useRecipeStore.getState();
    startCooking({
      recipeId: sessionRecipeId,
      dbRecipeId: recipeDbId,
      recipeName: recipe.title || 'Untitled Recipe',
      steps: cookingSteps,
      servings: recipe.servings || 1,
      checklists: {
        ingredients: cookingIngredients,
        utensils: [],
      },
    });
    console.log('[CookingMode] Cooking session initialized', {
      recipeId: sessionRecipeId,
      totalSteps: cookingSteps.length,
      totalIngredients: cookingIngredients.length,
    });

    // Show the stepper
    setIsStepperVisible(true);
          }}
          onForkSubmit={async (changes) => {
        // Navigate to generating screen
        router.push('/generating');

        // Start fork generation
        setWasGeneratingFork(true);
        const { generateRecipeWithImage } = useRecipeStore.getState();
        try {
          await generateRecipeWithImage({
                prompt: `Create a new recipe based on "${recipe.title}" with these modifications: ${changes}.`,
                imageStyle: recipe.style || 'comfort',
                dietaryTags: recipe.dietary_tags || [],
                servings: recipe.servings || 4,
                originalRecipeId: recipe.id,
                userForkInput: changes,
          });
        } catch (error) {
          console.error('Fork generation failed:', error);
          setWasGeneratingFork(false);
        }
          }}
        />

        <View style={{ height: 32 }} />
      </ScrollView>




      {/* Cooking Stepper Sheet */}
      <CookingStepperSheet
        visible={isStepperVisible}
        onClose={() => setIsStepperVisible(false)}
        recipeId={recipe.id}
        steps={recipe.steps} // Fallback for display
        ingredients={safeArray(recipe.ingredients).map((ingredient: any) => {
          if (typeof ingredient === 'string') {
            return ingredient;
          }
          return formatIngredientDisplay(ingredient);
        })} // Fallback for display - formatted with quantities
        recipeTitle={recipe.title} // Fallback for display
      />

      {/* Comments Modal */}
      <CommentsModal
        visible={showCommentsModal}
        onClose={() => setShowCommentsModal(false)}
        comments={comments}
        isLoading={isLoadingComments}
        currentUserId={user?.id}
        userAvatarUrl={user?.avatar_url}
        userDisplayName={user?.display_name || user?.username}
        onDelete={async (cId) => {
          await deleteComment(cId, user!.id);
          await loadComments();
        }}
        onCreate={async (text, parentCommentId) => {
          await createComment(recipe.id, text, parentCommentId);
          await loadComments();
        }}
      />

      {/* Reviews Modal */}
      <ReviewsModal
        visible={showReviewsModal}
        onClose={() => setShowReviewsModal(false)}
        recipeId={recipe?.id || ''}
      />

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollView: { flex: 1 },
});
