import { useState, useEffect } from 'react';
import { View, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@contexts';
import { useRecipeStore } from '@stores';
import { useAuthStore } from '@stores/authStore';
import { useSocialStore } from '@stores/socialStore';
import { useRouter } from 'expo-router';
import { RemixModal, SearchModal, GeneratingModal } from '@components/recipe';
import { SearchModal as SearchModalBase } from '@components/search';
import { FeedHeader, FeedTabs, FeedList } from '@components/feed';
import { useFeedData, useImpressionTracking, useRecipeActions } from '@hooks';
import { safeArray } from '@utils/validation';

export default function FeedScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { user } = useAuthStore();
  const { loadFollowing } = useSocialStore();
  const [activeTab, setActiveTab] = useState<'following' | 'foryou'>('foryou');
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);

  // Remix modal state
  const [isRemixModalOpen, setIsRemixModalOpen] = useState(false);
  const [recipeToRemix, setRecipeToRemix] = useState<any>(null);

  // Use unified feed data hook
  const { feedRecipes, isLoadingFeed, isLoadingMore, hasMoreRecipes, loadFeedData, loadMoreRecipes } =
    useFeedData(activeTab, user?.id);

  // Use impression tracking hook
  const { handleViewableItemsChanged } = useImpressionTracking(activeTab, user?.id);

  // Use recipe actions hook
  const { handleLikeRecipe, handleSaveRecipe, handleShareRecipe } = useRecipeActions();

  // Store helpers
  const { isRecipeLiked, isRecipeInCookbook, isGenerating, currentRecipe, generationProgress } = useRecipeStore();

  // Remix generation tracking
  const [wasGeneratingRemix, setWasGeneratingRemix] = useState(false);

  // Load following data when user changes
  useEffect(() => {
    if (user?.id) {
      loadFollowing(user.id);
    }
  }, [user?.id]);

  // Watch for remix generation completion
  useEffect(() => {
    if (wasGeneratingRemix && !isGenerating && currentRecipe) {
      setWasGeneratingRemix(false);
      router.push('/(tabs)/cookbook');
    }
  }, [isGenerating, currentRecipe, wasGeneratingRemix, router]);

  const handleRecipePress = (recipe: any) => {
    router.push(`/recipe/${recipe.id}`);
  };

  const handleRefresh = async () => {
    await loadFeedData(true);
  };

  const handleRemix = async (changes: string) => {
    if (!recipeToRemix) return;

    // Safely format ingredients and steps
    const ingredientList = safeArray(recipeToRemix.ingredients)
      .map((i: any) => {
        if (typeof i === 'string') return i;
        const amount = i?.amount || '';
        const unit = i?.unit || '';
        const name = i?.name || i?.item || '';
        return [amount, unit, name].filter(Boolean).join(' ').trim();
      })
      .filter(Boolean);

    const stepList = safeArray(recipeToRemix.steps)
      .map((s: any) => (typeof s === 'string' ? s : s?.instruction || s?.text || ''))
      .filter(Boolean);

    const ingredientsText = ingredientList.length > 0 ? ingredientList.join(', ') : 'Not specified';
    const stepsText = stepList.length > 0 ? stepList.join('. ') : 'Not specified';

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

    // Start remix generation
    setWasGeneratingRemix(true);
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
      setWasGeneratingRemix(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      {/* Header */}
      <FeedHeader onSearchPress={() => setIsSearchModalOpen(true)} />

      {/* Tabs */}
      <FeedTabs activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Feed List */}
      <FeedList
        recipes={feedRecipes}
        isLoading={isLoadingFeed}
        isLoadingMore={isLoadingMore}
        hasMore={hasMoreRecipes}
        activeTab={activeTab}
        onRecipePress={handleRecipePress}
        onSave={(recipe) => handleSaveRecipe(recipe)}
        onLike={(recipe) => handleLikeRecipe(recipe.id)}
        onShare={(recipe) => handleShareRecipe(recipe)}
        onRemix={(recipe) => {
          setRecipeToRemix(recipe);
          setIsRemixModalOpen(true);
        }}
        onViewableItemsChanged={handleViewableItemsChanged}
        onEndReached={loadMoreRecipes}
        onRefresh={handleRefresh}
        refreshing={isLoadingFeed}
        isRecipeLiked={isRecipeLiked}
        isRecipeInCookbook={isRecipeInCookbook}
      />

      {/* Remix Modal */}
      <RemixModal
        visible={isRemixModalOpen}
        onClose={() => setIsRemixModalOpen(false)}
        onSubmit={handleRemix}
        recipe={recipeToRemix}
      />

      {/* Search Modal */}
      <SearchModalBase
        isVisible={isSearchModalOpen}
        onClose={() => setIsSearchModalOpen(false)}
        placeholder="Search recipes..."
        searchType="feed"
      />

      {/* Generating Modal */}
      <GeneratingModal
        isVisible={wasGeneratingRemix || isGenerating}
        progress={generationProgress}
      />
    </SafeAreaView>
  );
}
