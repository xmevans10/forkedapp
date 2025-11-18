import { useState, useCallback, useEffect } from 'react';
import { View, Alert, ScrollView, RefreshControl } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { Text, EmptyState, BannerNotification } from '@components/base';
import { ForkModal, ResumeCookingBanner } from '@components/recipe';
import { SearchModal } from '@components/search';
import { CookbookHeader, CookbookTabs, DraftsSectionEnhanced, SavedSection } from '@components/cookbook';
import { useTheme } from '@contexts';
import { useAuthStore, useRecipeStore } from '@stores';
import { publishRecipe, deleteRecipe, bulkDeleteRecipes, bulkPublishRecipes, unsaveRecipe, bulkUnsaveRecipes } from '@services/recipes';
import { useCookbookData, useNotification } from '@hooks';
import { useRouter } from 'expo-router';
import { spacing } from '@constants';
import type { Recipe } from '@types';

type Tab = 'drafts' | 'cooking';

const normalizeCookbookTab = (value?: string): Tab => {
  if (value === 'cooking' || value === 'saved') {
    return 'cooking';
  }
  return 'drafts';
};

export default function CookbookScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const { user } = useAuthStore();

  const [activeTab, setActiveTab] = useState<Tab>(() => {
    // Initialize tab from URL parameter, defaulting to 'drafts'
    return normalizeCookbookTab(tab);
  });
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);

  // Fork modal state
  const [isForkModalOpen, setIsForkModalOpen] = useState(false);
  const [recipeToFork, setRecipeToFork] = useState<any>(null);

  // Notification hook for banners
  const { bannerVisible, bannerMessage, bannerType, showBanner, dismissBanner } = useNotification();

  // Use unified cookbook data hook
  const { savedRecipes, draftRecipes, counts, refetch } = useCookbookData(user?.id);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Store helpers for generation tracking
  const { isGenerating, currentRecipe, generationProgress } = useRecipeStore();

  // Fork generation tracking
  const [wasGeneratingFork, setWasGeneratingFork] = useState(false);

  // Watch for fork generation completion
  useEffect(() => {
    if (wasGeneratingFork && !isGenerating && currentRecipe) {
      setWasGeneratingFork(false);
      // Switch to drafts tab and refresh
      setActiveTab('drafts');
      refetch();
    }
  }, [isGenerating, currentRecipe, wasGeneratingFork, refetch]);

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

  const handleUnsave = async (recipe: Recipe) => {
    if (!user?.id) return;
    
    try {
      const success = await unsaveRecipe(recipe.id, user.id);
      if (success) {
        showBanner('removed from cooking list ✨', 'info');
        await refetch();
      } else {
        showBanner('couldn\'t update your cooking list', 'error');
      }
    } catch (error) {
      console.error('Error unsaving recipe:', error);
      showBanner('couldn\'t update your cooking list', 'error');
    }
  };

  const handleFork = async (changes: string) => {
    if (!recipeToFork) return;

    // Safely format ingredients and steps
    const ingredientsText = recipeToFork.ingredients?.map((i: any) =>
      `${i.amount || ''} ${i.name || i.item || ''}`
    ).join(', ') || 'Not specified';

    const stepsText = recipeToFork.steps?.map((s: any) =>
      s.instruction || s
    ).join('. ') || 'Not specified';

    // Build fork prompt with original recipe context
    const forkPrompt = `Create a new recipe based on "${recipeToFork.title}" with these modifications: ${changes}.

Original recipe details:
- Description: ${recipeToFork.description || 'No description'}
- Style: ${recipeToFork.style || recipeToFork.cuisine || 'comfort'}
- Ingredients: ${ingredientsText}
- Steps: ${stepsText}

Generate a simple title following the pattern "Forked [new item]" (e.g., "Forked Gelato Sundae" for gelato version of sundae). Keep the same general structure but apply the requested changes.`;

    // Log telemetry
    const { logTelemetry } = await import('@utils/telemetry');
    logTelemetry('fork_started', { original_recipe_id: recipeToFork.id });

    // Close modal
    setIsForkModalOpen(false);

    // Navigate to generating screen
    router.push('/generating');

    // Start fork generation
    setWasGeneratingFork(true);
    const { useRecipeStore } = await import('@stores');
    const { generateRecipeWithImage } = useRecipeStore.getState();
    try {
      await generateRecipeWithImage({
        prompt: forkPrompt,
        style: recipeToFork.style || 'comfort',
        dietaryTags: recipeToFork.dietary_tags || recipeToFork.dietaryTags || [],
        servings: recipeToFork.servings || 4,
        originalRecipeId: recipeToFork.id,
      });
    } catch (error) {
      console.error('Fork generation failed:', error);
      setWasGeneratingFork(false);
    }
  };

  const handleRecipePress = (recipe: Recipe) => {
    router.push(`/recipe/${recipe.id}`);
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refetch();
    setIsRefreshing(false);
  };

  const handleBulkDelete = async (recipeIds: string[]) => {
    const result = await bulkDeleteRecipes(recipeIds);
    if (result.success) {
      showBanner(`${result.deletedCount} recipe${result.deletedCount > 1 ? 's' : ''} deleted ✨`, 'info');
      await refetch();
    } else {
      showBanner('couldn\'t delete some recipes', 'error');
    }
  };

  const handleBulkPublish = async (recipeIds: string[]) => {
    const result = await bulkPublishRecipes(recipeIds);
    if (result.success) {
      showBanner(`${result.publishedCount} recipe${result.publishedCount > 1 ? 's' : ''} published! 🎉`, 'success');
      await refetch();
    } else {
      showBanner('couldn\'t publish some recipes', 'error');
    }
  };

  const handleBulkUnsave = async (recipeIds: string[]) => {
    if (!user?.id) return;
    
    try {
      const result = await bulkUnsaveRecipes(user.id, recipeIds);
      if (result.success) {
        showBanner(`${result.unsavedCount} recipe${result.unsavedCount > 1 ? 's' : ''} removed from cooking list ✨`, 'info');
        await refetch();
      } else {
        showBanner('couldn\'t update your cooking list', 'error');
      }
    } catch (error) {
      console.error('Error bulk unsaving recipes:', error);
      showBanner('couldn\'t update your cooking list', 'error');
    }
  };

  const handleToggleSelectionMode = () => {
    setSelectionMode(!selectionMode);
  };

  const handleSelectionModeChange = (isSelectionMode: boolean) => {
    setSelectionMode(isSelectionMode);
  };

  const handleTabChange = (newTab: Tab) => {
    setActiveTab(newTab);
    // Update URL parameter
    router.setParams({ tab: newTab });
  };

  // Reset selection mode when switching tabs
  useEffect(() => {
    setSelectionMode(false);
  }, [activeTab]);

  // Sync activeTab with URL parameter
  useEffect(() => {
    const validTab = normalizeCookbookTab(tab);
    if (validTab !== activeTab) {
      setActiveTab(validTab);
    }
  }, [tab, activeTab]);

  const currentRecipes = activeTab === 'cooking' ? savedRecipes : draftRecipes;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      {/* Header */}
      <CookbookHeader
        selectionMode={selectionMode}
        onSelectPress={handleToggleSelectionMode}
        onSearchPress={() => setIsSearchModalOpen(true)}
      />

      {/* Tab Bar */}
      <CookbookTabs
        activeTab={activeTab}
        onTabChange={handleTabChange}
        draftCount={counts.drafts + counts.localPending}
        cookingCount={savedRecipes.length}
      />

      {/* Recipe List or Sections */}
      {currentRecipes.length === 0 ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1 }}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor={colors.accentPrimary}
              colors={[colors.accentPrimary]}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {activeTab === 'drafts' ? (
            <DraftsSectionEnhanced
              recipes={[]}
              onRecipePress={handleRecipePress}
              onPublish={handlePublish}
              onDelete={handleDelete}
              onRemix={(recipe) => {
                setRecipeToFork(recipe);
                setIsRemixModalOpen(true);
              }}
              onBulkDelete={handleBulkDelete}
              onBulkPublish={handleBulkPublish}
              externalSelectionMode={selectionMode}
              onSelectionModeChange={handleSelectionModeChange}
            />
          ) : (
            <SavedSection
              recipes={[]}
              onRecipePress={handleRecipePress}
              onRemix={(recipe) => {
                setRecipeToFork(recipe);
                setIsRemixModalOpen(true);
              }}
              onUnsave={handleUnsave}
              onBulkUnsave={handleBulkUnsave}
              externalSelectionMode={selectionMode}
              onSelectionModeChange={handleSelectionModeChange}
              header={<ResumeCookingBanner />}
            />
          )}
        </ScrollView>
      ) : activeTab === 'drafts' ? (
        <DraftsSectionEnhanced
          recipes={draftRecipes}
          onRecipePress={handleRecipePress}
          onPublish={handlePublish}
          onDelete={handleDelete}
          onRemix={(recipe) => {
            setRecipeToRemix(recipe);
            setIsRemixModalOpen(true);
          }}
          onBulkDelete={handleBulkDelete}
          onBulkPublish={handleBulkPublish}
          onRefresh={handleRefresh}
          refreshing={isRefreshing}
          externalSelectionMode={selectionMode}
          onSelectionModeChange={handleSelectionModeChange}
        />
      ) : (
        <SavedSection
          recipes={savedRecipes}
          onRecipePress={handleRecipePress}
          onRemix={(recipe) => {
            setRecipeToRemix(recipe);
            setIsRemixModalOpen(true);
          }}
          onUnsave={handleUnsave}
          onBulkUnsave={handleBulkUnsave}
          onRefresh={handleRefresh}
          refreshing={isRefreshing}
          externalSelectionMode={selectionMode}
          onSelectionModeChange={handleSelectionModeChange}
          header={<ResumeCookingBanner />}
        />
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
        placeholder="search your recipes..."
        searchType="cookbook"
      />

      {/* Fork Modal */}
      <ForkModal
        visible={isForkModalOpen}
        onClose={() => setIsForkModalOpen(false)}
        onSubmit={handleFork}
        recipe={recipeToFork}
      />

    </SafeAreaView>
  );
}
