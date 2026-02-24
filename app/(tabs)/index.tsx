import { View, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useTheme } from '@contexts';
import { useRecipeStore } from '@stores';
import { useAuthStore } from '@stores/authStore';
import { useSocialStore } from '@stores/socialStore';
import { useRouter } from 'expo-router';
import { ForkModal } from '@components/recipe';
import { SearchModal as SearchModalBase } from '@components/search';
import { FeedTabs, FeedList } from '@components/feed';
import { useFeedData, useImpressionTracking, useRecipeActions } from '@hooks';
import { safeArray } from '@utils/validation';
import { useFocusEffect } from 'expo-router';
import { logTelemetry } from '@utils/telemetry';
import { useCallback, useState, useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';

export default function FeedScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { user } = useAuthStore();
  const { loadFollowing } = useSocialStore();
  const [activeTab, setActiveTab] = useState<'following' | 'foryou'>('foryou');
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);

  // Fork modal state
  const [isForkModalOpen, setIsForkModalOpen] = useState(false);
  const [recipeToFork, setRecipeToFork] = useState<any>(null);

  // Use unified feed data hook
  const { feedRecipes, isLoadingFeed, isLoadingMore, hasMoreRecipes, loadFeedData, loadMoreRecipes } =
    useFeedData(activeTab, user?.id);

  // Use impression tracking hook
  const { handleViewableItemsChanged } = useImpressionTracking(activeTab, user?.id);

  // Use recipe actions hook
  const { handleLikeRecipe, handleSaveRecipe, handleShareRecipe } = useRecipeActions();

  // Store helpers
  const { isRecipeLiked, isRecipeInCookbook, isGenerating, currentRecipe } = useRecipeStore();

  // Fork generation tracking
  const [wasGeneratingFork, setWasGeneratingFork] = useState(false);

  // Load following data when user changes
  useEffect(() => {
    if (user?.id) {
      loadFollowing(user.id);
    }
  }, [user?.id]);

  // Track time on feed
  useFocusEffect(
    useCallback(() => {
      const startTime = Date.now();

      return () => {
        const duration = Date.now() - startTime;
        if (duration > 1000) { // Only log if spent more than 1 second
          logTelemetry('feed_view_duration', {
            duration_ms: duration,
            tab: activeTab,
            user_id: user?.id,
          });
        }
      };
    }, [activeTab, user?.id])
  );

  // Watch for fork generation completion
  useEffect(() => {
    if (wasGeneratingFork && !isGenerating && currentRecipe) {
      setWasGeneratingFork(false);
      router.push('/(tabs)/cookbook');
    }
  }, [isGenerating, currentRecipe, wasGeneratingFork, router]);



  const handleRecipePress = (recipe: any) => {
    // Log click with time of day
    const hour = new Date().getHours();
    const timeOfDay = hour < 11 ? 'breakfast' : hour < 15 ? 'lunch' : hour < 22 ? 'dinner' : 'late_night';

    logTelemetry('feed_recipe_click', {
      recipe_id: recipe.id,
      recipe_title: recipe.title,
      tab: activeTab,
      time_of_day: timeOfDay,
      user_id: user?.id,
    });

    router.push(`/recipe/${recipe.id}`);
  };

  const handleRefresh = async () => {
    await loadFeedData(true);
  };

  const handleFork = async (changes: string) => {
    if (!recipeToFork) return;

    // Safely format ingredients and steps
    const ingredientList = safeArray(recipeToFork.ingredients)
      .map((i: any) => {
        if (typeof i === 'string') return i;
        const amount = i?.amount || '';
        const unit = i?.unit || '';
        const name = i?.name || i?.item || '';
        return [amount, unit, name].filter(Boolean).join(' ').trim();
      })
      .filter(Boolean);

    const stepList = safeArray(recipeToFork.steps)
      .map((s: any) => (typeof s === 'string' ? s : s?.instruction || s?.text || ''))
      .filter(Boolean);

    const ingredientsText = ingredientList.length > 0 ? ingredientList.join(', ') : 'Not specified';
    const stepsText = stepList.length > 0 ? stepList.join('. ') : 'Not specified';

    // Build fork prompt with original recipe context
    const forkPrompt = `Create a new recipe based on "${recipeToFork.title}" with these modifications: ${changes}.

Original recipe details:
- Description: ${recipeToFork.description || 'No description'}
- Style: ${recipeToFork.style || recipeToFork.cuisine || 'comfort'}
- Ingredients: ${ingredientsText}
- Steps: ${stepsText}

Keep the same general structure but apply the requested changes.`;

    // Log telemetry
    const { logTelemetry } = await import('@utils/telemetry');
    logTelemetry('fork_started', { original_recipe_id: recipeToFork.id });

    // Close modal
    setIsForkModalOpen(false);

    // Navigate to generating screen
    router.push('/generating');

    // Start fork generation
    setWasGeneratingFork(true);
    const { generateRecipeWithImage } = useRecipeStore.getState();
    try {
      await generateRecipeWithImage({
        prompt: forkPrompt,
        imageStyle: recipeToFork.style || 'comfort',
        dietaryTags: recipeToFork.dietary_tags || recipeToFork.dietaryTags || [],
        servings: recipeToFork.servings || 4,
        originalRecipeId: recipeToFork.id,
        userForkInput: changes,
      });
    } catch (error) {
      console.error('Fork generation failed:', error);
      setWasGeneratingFork(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <StatusBar style="light" />

      {/* Tabs and Search Row */}
      <View style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingRight: 16,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
      }}>
        <View style={{ flex: 1 }}>
          <FeedTabs activeTab={activeTab} onTabChange={setActiveTab} />
        </View>
        <TouchableOpacity
          onPress={() => setIsSearchModalOpen(true)}
          style={{ padding: 8 }}
        >
          <Ionicons name="search" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Feed List */}
      <FeedList
        recipes={feedRecipes}
        isLoading={isLoadingFeed}
        isLoadingMore={isLoadingMore}
        hasMore={hasMoreRecipes}
        activeTab={activeTab}
        onRecipePress={handleRecipePress}
        onSave={(recipe) => handleSaveRecipe(recipe.id)}
        onLike={(recipe) => handleLikeRecipe(recipe.id)}
        onShare={(recipe) => handleShareRecipe(recipe)}
        onRemix={(recipe) => {
          setRecipeToFork(recipe);
          setIsForkModalOpen(true);
        }}
        onViewableItemsChanged={handleViewableItemsChanged}
        onEndReached={loadMoreRecipes}
        onRefresh={handleRefresh}
        refreshing={isLoadingFeed}
        isRecipeLiked={isRecipeLiked}
        isRecipeInCookbook={isRecipeInCookbook}
      />

      {/* Fork Modal */}
      <ForkModal
        visible={isForkModalOpen}
        onClose={() => setIsForkModalOpen(false)}
        onSubmit={handleFork}
        recipe={recipeToFork}
      />

      {/* Search Modal */}
      <SearchModalBase
        isVisible={isSearchModalOpen}
        onClose={() => setIsSearchModalOpen(false)}
        placeholder="search recipes..."
        searchType="feed"
      />

    </SafeAreaView>
  );
}
