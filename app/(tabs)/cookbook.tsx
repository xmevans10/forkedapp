import { useState, useEffect, useCallback } from 'react';
import { View, TouchableOpacity, RefreshControl, Alert, ScrollView } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text, EmptyState, Button, BannerNotification } from '@components/base';
import { RecipeCard, RemixModal } from '@components/recipe';
import { SearchModal } from '@components/search';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores';
import { getUserRecipes, publishRecipe, deleteRecipe } from '@services/recipes';
import { useDrafts, useRecipeCounts } from '@hooks';
import { useRouter } from 'expo-router';
import type { Recipe } from '@types';

type Tab = 'published' | 'drafts';

export default function CookbookScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { user } = useAuthStore();
  
  const [activeTab, setActiveTab] = useState<Tab>('drafts');
  const [publishedRecipes, setPublishedRecipes] = useState<Recipe[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  
  // Remix modal state
  const [isRemixModalOpen, setIsRemixModalOpen] = useState(false);
  const [recipeToRemix, setRecipeToRemix] = useState<any>(null);
  
  // Use new hook to merge DB + local pending drafts
  const { drafts: draftRecipes, refetch: refetchDrafts } = useDrafts(user?.id);
  
  // Use unified counting logic
  const { counts } = useRecipeCounts(user?.id);
  
  // Banner notification state
  const [bannerVisible, setBannerVisible] = useState(false);
  const [bannerMessage, setBannerMessage] = useState('');
  const [bannerType, setBannerType] = useState<'success' | 'info' | 'error'>('info');

  const showBanner = (message: string, type: 'success' | 'info' | 'error' = 'info') => {
    setBannerMessage(message);
    setBannerType(type);
    setBannerVisible(true);
  };

  const fetchPublished = useCallback(async () => {
    if (!user) return;
    
    try {
      const published = await getUserRecipes(user.id);
      setPublishedRecipes(published);
    } catch (error) {
      console.error('Error fetching recipes:', error);
      showBanner('couldn\'t load recipes', 'error');
    }
  }, [user]);

  useEffect(() => {
    fetchPublished();
  }, [fetchPublished]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      fetchPublished(),
      refetchDrafts(),
    ]);
    setRefreshing(false);
  };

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
              await Promise.all([fetchPublished(), refetchDrafts()]);
            } else {
              showBanner('couldn\'t publish that recipe', 'error');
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
              await Promise.all([fetchPublished(), refetchDrafts()]);
            } else {
              showBanner('couldn\'t delete that recipe', 'error');
            }
          },
        },
      ]
    );
  };

  const handleRecipePress = (recipe: Recipe) => {
    router.push(`/recipe/${recipe.id}`);
  };

  const currentRecipes = activeTab === 'published' ? publishedRecipes : draftRecipes;

  const renderRecipeItem = ({ item }: { item: Recipe }) => (
    <View style={{ marginBottom: 16 }}>
      <RecipeCard
        recipe={{
          id: item.id,
          title: item.title,
          description: item.description || '',
          imageUrl: item.image_url || undefined,
          authorName: user?.display_name || user?.username || 'You',
          author: user?.username || 'you',
          authorAvatarUrl: user?.avatar_url || undefined,
          prepTime: item.prep_time || 0,
          cookTime: item.cook_time || 0,
          timeMinutes: (item.prep_time || 0) + (item.cook_time || 0),
          servings: item.servings || 4,
          difficulty: (item.difficulty || 'medium') as 'easy' | 'medium' | 'hard',
          dietaryTags: item.dietary_tags || [],
          style: item.style || '',
          ingredients: item.ingredients || [],
          steps: (item.steps || []).map((step: any) => 
            typeof step === 'string' ? step : step.instruction || step
          ),
        }}
        onPress={() => handleRecipePress(item)}
        onRemix={() => {
          setRecipeToRemix(item);
          setIsRemixModalOpen(true);
        }}
        variant="default"
      />
      {activeTab === 'drafts' && (
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          <View style={{ flex: 1, marginRight: 4 }}>
            <Button
              variant="primary"
              size="sm"
              onPress={() => handlePublish(item)}
            >
              publish
            </Button>
          </View>
          <View style={{ flex: 1, marginLeft: 4 }}>
            <Button
              variant="secondary"
              size="sm"
              onPress={() => handleDelete(item)}
            >
              delete
            </Button>
          </View>
        </View>
      )}
    </View>
  );

  const renderEmptyState = () => (
    <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 24 }}>
      <EmptyState
        title={activeTab === 'published' ? 'no published recipes yet' : 'no drafts yet'}
        description={
          activeTab === 'published'
            ? 'publish your draft recipes to share them'
            : 'generate a recipe to get started'
        }
      />
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      {/* Header */}
      <View style={{ 
        flexDirection: 'row', 
        alignItems: 'center', 
        justifyContent: 'space-between',
        paddingHorizontal: 24, 
        paddingTop: 16, 
        paddingBottom: 8 
      }}>
        <Text size="xxl" weight="bold" style={{ color: colors.text }}>
          my cookbook
        </Text>
        <TouchableOpacity
          onPress={() => setIsSearchModalOpen(true)}
          style={{ padding: 8 }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="search" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Tab Bar */}
      <View
        style={{
          flexDirection: 'row',
          paddingHorizontal: 24,
          marginBottom: 16,
          gap: 12,
        }}
      >
        <TouchableOpacity
          style={{
            flex: 1,
            paddingVertical: 12,
            borderRadius: 8,
            backgroundColor: activeTab === 'drafts' ? colors.accentPrimary : colors.backgroundSecondary,
          }}
          onPress={() => setActiveTab('drafts')}
        >
          <Text
            size="sm"
            weight="semibold"
            style={{
              color: activeTab === 'drafts' ? '#FFFFFF' : colors.textSecondary,
              textAlign: 'center',
            }}
          >
            drafts ({counts.drafts + counts.localPending})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={{
            flex: 1,
            paddingVertical: 12,
            borderRadius: 8,
            backgroundColor: activeTab === 'published' ? colors.accentPrimary : colors.backgroundSecondary,
          }}
          onPress={() => setActiveTab('published')}
        >
          <Text
            size="sm"
            weight="semibold"
            style={{
              color: activeTab === 'published' ? '#FFFFFF' : colors.textSecondary,
              textAlign: 'center',
            }}
          >
            published ({counts.published})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Recipe List */}
      {currentRecipes.length === 0 ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.accentPrimary}
              colors={[colors.accentPrimary]}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {renderEmptyState()}
        </ScrollView>
      ) : (
        <FlashList
          data={currentRecipes}
          estimatedItemSize={450}
          renderItem={renderRecipeItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 8 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.accentPrimary}
              colors={[colors.accentPrimary]}
            />
          }
        />
      )}

      {/* Banner Notification */}
      <BannerNotification
        visible={bannerVisible}
        message={bannerMessage}
        type={bannerType}
        onDismiss={() => setBannerVisible(false)}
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
