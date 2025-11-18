import { useState, useCallback, useEffect } from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet, Share, Alert, Modal, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { Text, Divider, Spinner, Input, TextArea, ComboBox, TagInput } from '@components/base';
import { CommentList, CommentInput, ForkModal, CommentsModal, ReviewsModal } from '@components/recipe';
import { RecipeHeader, RecipeInfo, RecipeMetadata } from '@components/recipe-detail';
import { useTheme } from '@contexts';
import { useRecipeStore, useAuthStore } from '@stores';
import { useRecipeDetail, useRealtimeComments } from '@hooks';
import { DIETARY_TAGS } from '@services/recipeGeneration';
import { getRecipeComments, createComment, deleteComment } from '@services/comments';
import { publishRecipe, updateRecipe, deleteRecipe, getForkSource } from '@services/recipes';
import { safeArray, formatIngredientDisplay } from '@utils/index';
import { MEAL_TYPES, SPICE_LEVELS, COURSE_TYPES } from '@types/database';
import { CookingStepperSheet } from '@components/recipe';

type TabType = 'ingredients' | 'steps' | 'comments' | 'reviews';

export default function RecipeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const router = useRouter();
  const { user } = useAuthStore();

  // Use recipe detail hook
  const { recipe, isLoading, likeCount, loadRecipe } = useRecipeDetail(id);

  // Store helpers for generation tracking
  const { isGenerating, currentRecipe, generationProgress } = useRecipeStore();

  // Store selectors for cooking session management
  const sessionStatus = useRecipeStore((s) => s.sessionStatus);
  const storeRecipeId = useRecipeStore((s) => s.recipeId);
  const saveRecipeToCookbook = useRecipeStore((s) => s.saveRecipeToCookbook);
  const isRecipeInCookbook = useRecipeStore((s) => s.isRecipeInCookbook);

  // Local state
  const [activeTab, setActiveTab] = useState<TabType>('ingredients');
  const [comments, setComments] = useState<any[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [isForkModalOpen, setIsForkModalOpen] = useState(false);
  const [recipeToFork, setRecipeToFork] = useState<any>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [isStepperVisible, setIsStepperVisible] = useState(false);
  const [showCommentsModal, setShowCommentsModal] = useState(false);
  const [showReviewsModal, setShowReviewsModal] = useState(false);

  // Fork generation tracking
  const [wasGeneratingFork, setWasGeneratingFork] = useState(false);
  const [isFork, setIsFork] = useState(false);

  // Edit state
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCaption, setEditCaption] = useState('');
  const [editDietaryTags, setEditDietaryTags] = useState<string[]>([]);
  const [isSavingEdits, setIsSavingEdits] = useState(false);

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

  const handleShare = async () => {
    try {
      // Use direct Supabase Edge Function URL until domain proxy is configured
      // Format: https://{project-ref}.supabase.co/functions/v1/recipe-share/{recipeId}
      const supabaseUrl = Constants.expoConfig?.extra?.SUPABASE_URL || '';
      const projectRef = supabaseUrl.replace('https://', '').replace('.supabase.co', '');
      const shareUrl = `https://${projectRef}.supabase.co/functions/v1/recipe-share/${recipe.id}`;

      if (Platform.OS === 'ios') {
        // iOS: Use only url parameter - iOS will generate preview from Open Graph tags
        // Including message can cause binary plist encoding issues
        await Share.share({
          url: shareUrl,
        });
      } else {
        // Android: Use message and title (Android doesn't support url parameter)
        const shareText = `Check out this recipe: ${recipe.title}\n\nBy ${recipe.authorName} (@${recipe.author})`;
        await Share.share({
          message: `${shareText}\n\n${shareUrl}`,
          title: recipe.title,
        });
      }
    } catch (error) {
      console.error('Share failed:', error);
    }
  };

  const handlePost = async () => {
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
  };

  const handleDelete = () => {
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
  };

  const handleStartCooking = () => {
    if (!recipe?.id) return;

    console.log('[CookingMode] Start cooking pressed', {
      recipeId: recipe.id,
      recipeTitle: recipe.title,
      activeTab,
      fromRecipeDetail: true,
    });

    const alreadySaved = isRecipeInCookbook(recipe.id);
    if (!alreadySaved) {
      saveRecipeToCookbook(recipe);
      if (user?.id) {
        import('@services/recipes').then(({ saveRecipe }) => {
          saveRecipe(recipe.id, user.id).catch((error) => {
            console.error('Failed to add recipe to cooking list before starting session:', error);
          });
        });
        console.log('[CookingMode] Auto-added recipe to cooking list', {
          recipeId: recipe.id,
          userId: user.id,
        });
      }
    }

    // Check if there's already an active session for this recipe
    if (sessionStatus === 'active' && storeRecipeId === recipe.id) {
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

    const cookingIngredients = safeArray(recipe.ingredients).map((ingredient: any) =>
      typeof ingredient === 'string' ? ingredient : ingredient?.name || ''
    );

    // Initialize cooking session
    const { startCooking } = useRecipeStore.getState();
    startCooking({
      recipeId: recipe.id,
      recipeName: recipe.title || 'Untitled Recipe',
      steps: cookingSteps,
      servings: recipe.servings || 1,
      checklists: {
        ingredients: cookingIngredients,
        utensils: [],
      },
    });
    console.log('[CookingMode] Cooking session initialized', {
      recipeId: recipe.id,
      totalSteps: cookingSteps.length,
      totalIngredients: cookingIngredients.length,
    });

    // Show the stepper
    setIsStepperVisible(true);
  };

  const handleEdit = () => {
    // Only allow editing drafts (is_public === false)
    if (recipe.is_public) {
      Alert.alert('published recipes cannot be edited', 'only draft recipes can be modified.');
      return;
    }

    setEditTitle(recipe.title || '');
    setEditDescription(recipe.description || '');
    setEditCaption(recipe.caption || '');
    setEditDietaryTags(recipe.dietaryTags || []);
    setIsEditMode(true);
  };

  const handleSaveEdit = async () => {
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
        dietary_tags: editDietaryTags,
      };

      await updateRecipe(recipe.id, updates);
      setIsEditMode(false);
      Alert.alert('success!', 'recipe updated successfully! ✨');
      await loadRecipe();
    } catch (error) {
      console.error('Error updating recipe:', error);
      Alert.alert('oops!', 'couldn\'t update that recipe. try again?');
    } finally {
      setIsSavingEdits(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView style={styles.scrollView}>
        {/* Recipe Header - Image + back button */}
        <RecipeHeader
          imageUrl={recipe.imageUrl}
          onBackPress={handleBack}
          onActionMenuPress={() => setShowActionMenu(true)}
          isOwner={isOwner}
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


        {/* Tab Navigation */}
        <View style={styles.tabs}>
          {['ingredients', 'steps', 'comments', 'reviews'].map((tab) => (
            <TouchableOpacity
              key={tab}
              style={styles.tab}
              onPress={() => {
                if (tab === 'comments') {
                  setShowCommentsModal(true);
                  loadComments();
                } else if (tab === 'reviews') {
                  setShowReviewsModal(true);
                } else {
                  setActiveTab(tab as TabType);
                }
              }}
              activeOpacity={0.7}
            >
              <View style={[
                { flex: 1, alignItems: 'center' },
                activeTab === tab && { borderBottomColor: colors.accentPrimary, borderBottomWidth: 2, marginHorizontal: 4 }
              ]}>
                <Text size="base" weight={activeTab === tab ? 'bold' : 'regular'} style={{ color: activeTab === tab ? colors.text : colors.textSecondary }}>
                  {tab.charAt(0).toUpperCase() + tab.slice(1)}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Tab Content */}
        <View style={styles.tabContent}>
          {activeTab === 'ingredients' && (
            <View>
              {safeArray(recipe.ingredients).map((ingredient: any, idx: number) => (
                <View key={idx} style={styles.ingredientItem}>
                  <Ionicons name="ellipse" size={8} color={colors.textSecondary} style={{ marginTop: 8 }} />
                  <Text size="base" style={{ color: colors.text, marginLeft: 12, flex: 1 }}>
                    {formatIngredientDisplay(ingredient)}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {activeTab === 'steps' && (
            <View>
              {safeArray(recipe.steps).map((step: any, idx: number) => (
                <View key={idx} style={styles.stepItem}>
                  <Ionicons name="ellipse" size={8} color={colors.textSecondary} style={{ marginTop: 8 }} />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text size="sm" weight="medium" style={{ color: colors.textSecondary, marginBottom: 4 }}>
                      Step {idx + 1}
                    </Text>
                    <Text size="base" style={{ color: colors.text }}>
                      {typeof step === 'string' ? step : step?.instruction || 'Step'}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          {activeTab === 'reviews' && (
            <View style={styles.emptyState}>
              <Ionicons name="star-outline" size={48} color={colors.textTertiary} />
              <Text size="lg" weight="medium" style={{ color: colors.text, marginTop: 16, marginBottom: 8 }}>
                No reviews yet
              </Text>
              <Text size="base" style={{ color: colors.textSecondary, textAlign: 'center' }}>
                Be the first to share your experience cooking this recipe!
              </Text>
            </View>
          )}
        </View>

        {/* Bottom action button */}
        <View style={styles.bottomActions}>
          {isOwner && !recipe.is_public ? (
            <TouchableOpacity onPress={handlePost} style={[styles.button, { backgroundColor: colors.accentPrimary }]}>
              <Text size="base" weight="semibold" style={{ color: '#FFFFFF' }}>
                post to feed
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity onPress={handleStartCooking} style={[styles.button, { backgroundColor: colors.accentPrimary }]}>
              <Text size="base" weight="semibold" style={{ color: '#FFFFFF' }}>
                start cooking
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>

      {/* Action Menu */}
      <Modal visible={showActionMenu} transparent animationType="fade" onRequestClose={() => setShowActionMenu(false)}>
        <TouchableOpacity style={styles.actionMenuOverlay} activeOpacity={1} onPress={() => setShowActionMenu(false)}>
          <View style={[styles.actionMenu, { backgroundColor: colors.background }]}>
            {/* Edit Recipe - Only show for drafts */}
            {!recipe?.is_public && (
              <TouchableOpacity style={styles.actionMenuItem} onPress={() => { setShowActionMenu(false); handleEdit(); }}>
                <Ionicons name="create-outline" size={20} color={colors.accentPrimary} />
                <Text size="base" style={{ color: colors.text, marginLeft: 12 }}>
                  edit recipe
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.actionMenuItem} onPress={() => { setShowActionMenu(false); setRecipeToFork(recipe); setIsForkModalOpen(true); }}>
              <Ionicons name="git-branch-outline" size={20} color={colors.text} />
              <Text size="base" style={{ color: colors.text, marginLeft: 12 }}>
                fork recipe
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionMenuItem} onPress={() => { setShowActionMenu(false); handleShare(); }}>
              <Ionicons name="share-outline" size={20} color={colors.text} />
              <Text size="base" style={{ color: colors.text, marginLeft: 12 }}>
                share recipe
              </Text>
            </TouchableOpacity>
            {/* Delete Recipe - Only show for drafts */}
            {!recipe?.is_public && (
              <TouchableOpacity style={styles.actionMenuItem} onPress={() => { setShowActionMenu(false); handleDelete(); }}>
                <Ionicons name="trash-outline" size={20} color={colors.error} />
                <Text size="base" style={{ color: colors.error, marginLeft: 12 }}>
                  delete recipe
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Edit Modal */}
      <Modal visible={isEditMode} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setIsEditMode(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setIsEditMode(false)}>
              <Text size="base" weight="medium" style={{ color: colors.textSecondary }}>
                cancel
              </Text>
            </TouchableOpacity>
            <Text size="lg" weight="semibold" style={{ color: colors.text }}>
              edit recipe
            </Text>
            <TouchableOpacity onPress={handleSaveEdit} disabled={isSavingEdits}>
              <Text size="base" weight="semibold" style={{ color: isSavingEdits ? colors.textSecondary : colors.accentPrimary }}>
                {isSavingEdits ? 'saving...' : 'save'}
              </Text>
            </TouchableOpacity>
          </View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20 }}>
            <Input value={editTitle} onChangeText={setEditTitle} placeholder="Recipe title" maxLength={200} />
            <TextArea value={editDescription} onChangeText={setEditDescription} placeholder="Describe your recipe" maxLength={200} />
            <Input value={editCaption} onChangeText={setEditCaption} placeholder="Add a short caption" maxLength={200} />
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Fork Modal */}
      <ForkModal visible={isForkModalOpen} onClose={() => setIsForkModalOpen(false)} onSubmit={async (changes) => {
        if (!recipeToFork) return;
        const { logTelemetry } = await import('@utils/telemetry');
        logTelemetry('fork_started', { original_recipe_id: recipeToFork.id });
        setIsForkModalOpen(false);

        // Navigate to generating screen
        router.push('/generating');

        // Start fork generation
        setWasGeneratingFork(true);
        const { generateRecipeWithImage } = useRecipeStore.getState();
        try {
          await generateRecipeWithImage({
            prompt: `Create a new recipe based on "${recipeToFork.title}" with these modifications: ${changes}.`,
            style: recipeToFork.style || 'comfort',
            dietaryTags: recipeToFork.dietary_tags || [],
            servings: recipeToFork.servings || 4,
            originalRecipeId: recipeToFork.id,
          });
        } catch (error) {
          console.error('Fork generation failed:', error);
          setWasGeneratingFork(false);
        }
      }} recipe={recipeToFork} />

      {/* Cooking Stepper Sheet */}
      <CookingStepperSheet
        visible={isStepperVisible}
        onClose={() => setIsStepperVisible(false)}
        recipeId={recipe.id}
        steps={recipe.steps} // Fallback for display
        ingredients={recipe.ingredients} // Fallback for display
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
        onRefresh={loadComments}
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
  actionBar: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 40, paddingVertical: 4 },
  actionButton: { alignItems: 'center', padding: 6 },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#E5E4E2' },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabContent: { paddingTop: 16 },
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24 },
  ingredientItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingLeft: 8 },
  stepItem: { flexDirection: 'row', paddingVertical: 16, paddingLeft: 8 },
  calloutBox: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#F8F8F7', borderRadius: 8, marginTop: 16 },
  bottomActions: { marginTop: 32, marginBottom: 16, paddingHorizontal: 24 },
  button: { paddingVertical: 16, borderRadius: 8, alignItems: 'center' },
  actionMenuOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'flex-start', alignItems: 'flex-end', paddingTop: 56, paddingRight: 12 },
  actionMenu: { borderRadius: 12, paddingVertical: 8, minWidth: 200 },
  actionMenuItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 16 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#E5E5E5' },
});

