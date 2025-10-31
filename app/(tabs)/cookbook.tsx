import { useState, useCallback } from 'react';
import { View, Alert, ScrollView, RefreshControl } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, EmptyState, BannerNotification } from '@components/base';
import { RemixModal } from '@components/recipe';
import { SearchModal } from '@components/search';
import { CookbookHeader, CookbookTabs, DraftsSection, PublishedSection } from '@components/cookbook';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores';
import { publishRecipe, deleteRecipe } from '@services/recipes';
import { useCookbookData, useNotification } from '@hooks';
import { useRouter } from 'expo-router';
import type { Recipe } from '@types';

type Tab = 'published' | 'drafts';

export default function CookbookScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { user } = useAuthStore();

  const [activeTab, setActiveTab] = useState<Tab>('drafts');
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);

  // Remix modal state
  const [isRemixModalOpen, setIsRemixModalOpen] = useState(false);
  const [recipeToRemix, setRecipeToRemix] = useState<any>(null);

  // Notification hook for banners
  const { bannerVisible, bannerMessage, bannerType, showBanner, dismissBanner } = useNotification();

  // Use unified cookbook data hook
  const { publishedRecipes, draftRecipes, counts, refetch } = useCookbookData(user?.id);

  const handlePublish = async (recipe: Recipe) => {
    Alert.alert(
      'ready to share?',
      `publish "${recipe.title}" to your feed?`,
      [
        { text: 'cancel', style: 'cancel' },
        {
          text: 'publish',
          onPress: async () => {
            const success = await publishRecipe(recipe.id);
            if (success) {
              showBanner('recipe published! 🎉', 'success');
              await refetch();
            } else {
              showBanner('couldn\'t publish that recipe', 'error');
            }
          },
        },
      ]
    );
  };

  const handleDelete = async (recipe: Recipe) => {
    Alert.alert(
      'delete this recipe?',
      `delete "${recipe.title}"? this cannot be undone.`,
      [
        { text: 'cancel', style: 'cancel' },
        {
          text: 'delete',
          style: 'destructive',
          onPress: async () => {
            const success = await deleteRecipe(recipe.id);
            if (success) {
              showBanner('recipe deleted ✨', 'info');
              await refetch();
            } else {
              showBanner('couldn\'t delete that recipe', 'error');
            }
          },
        },
      ]
    );
  };

  const handleRemix = async (changes: string) => {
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
    const { useRecipeStore } = await import('@stores');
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

  const handleRecipePress = (recipe: Recipe) => {
    router.push(`/recipe/${recipe.id}`);
  };

  const handleRefresh = async () => {
    await refetch();
  };

  const currentRecipes = activeTab === 'published' ? publishedRecipes : draftRecipes;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      {/* Header */}
      <CookbookHeader onSearchPress={() => setIsSearchModalOpen(true)} />

      {/* Tab Bar */}
      <CookbookTabs
        activeTab={activeTab}
        onTabChange={setActiveTab}
        draftCount={counts.drafts + counts.localPending}
        publishedCount={counts.published}
      />

      {/* Recipe List or Sections */}
      {currentRecipes.length === 0 ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1 }}
          refreshControl={
            <RefreshControl
              refreshing={false}
              onRefresh={handleRefresh}
              tintColor={colors.accentPrimary}
              colors={[colors.accentPrimary]}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {activeTab === 'drafts' ? (
            <DraftsSection
              recipes={[]}
              onRecipePress={handleRecipePress}
              onPublish={handlePublish}
              onDelete={handleDelete}
              onRemix={(recipe) => {
                setRecipeToRemix(recipe);
                setIsRemixModalOpen(true);
              }}
            />
          ) : (
            <PublishedSection
              recipes={[]}
              onRecipePress={handleRecipePress}
              onRemix={(recipe) => {
                setRecipeToRemix(recipe);
                setIsRemixModalOpen(true);
              }}
            />
          )}
        </ScrollView>
      ) : activeTab === 'drafts' ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 8 }}
          refreshControl={
            <RefreshControl
              refreshing={false}
              onRefresh={handleRefresh}
              tintColor={colors.accentPrimary}
              colors={[colors.accentPrimary]}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          <DraftsSection
            recipes={draftRecipes}
            onRecipePress={handleRecipePress}
            onPublish={handlePublish}
            onDelete={handleDelete}
            onRemix={(recipe) => {
              setRecipeToRemix(recipe);
              setIsRemixModalOpen(true);
            }}
          />
        </ScrollView>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 8 }}
          refreshControl={
            <RefreshControl
              refreshing={false}
              onRefresh={handleRefresh}
              tintColor={colors.accentPrimary}
              colors={[colors.accentPrimary]}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          <PublishedSection
            recipes={publishedRecipes}
            onRecipePress={handleRecipePress}
            onRemix={(recipe) => {
              setRecipeToRemix(recipe);
              setIsRemixModalOpen(true);
            }}
          />
        </ScrollView>
      )}

      {/* Banner Notification */}
      <BannerNotification
        visible={bannerVisible}
        message={bannerMessage}
        type={bannerType}
        onDismiss={dismissBanner}
      />

      {/* Search Modal */}
      <SearchModal
        isVisible={isSearchModalOpen}
        onClose={() => setIsSearchModalOpen(false)}
        placeholder="Search your recipes..."
        searchType="cookbook"
      />

      {/* Remix Modal */}
      <RemixModal
        visible={isRemixModalOpen}
        onClose={() => setIsRemixModalOpen(false)}
        onSubmit={handleRemix}
        recipe={recipeToRemix}
      />
    </SafeAreaView>
  );
}
