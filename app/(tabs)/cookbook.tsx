import { useState, useEffect, useCallback } from 'react';
import { View, FlatList, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text, EmptyState, Button, BannerNotification } from '@components/base';
import { RecipeCard } from '@components/recipe';
import { SearchModal } from '@components/search';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores';
import { getUserRecipes, publishRecipe, deleteRecipe } from '@services/recipes';
import { useDrafts, useRecipeCounts } from '@hooks';
import { useRouter } from 'expo-router';
import type { Recipe } from '@types/database';

type Tab = 'published' | 'drafts';

export default function CookbookScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { user } = useAuthStore();
  
  const [activeTab, setActiveTab] = useState<Tab>('drafts');
  const [publishedRecipes, setPublishedRecipes] = useState<Recipe[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  
  // Use new hook to merge DB + local pending drafts
  const { drafts: draftRecipes, loading: draftsLoading, refetch: refetchDrafts } = useDrafts(user?.id);
  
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
    
    setIsLoading(true);
    try {
      const published = await getUserRecipes(user.id);
      setPublishedRecipes(published);
    } catch (error) {
      console.error('Error fetching recipes:', error);
      showBanner('Failed to load recipes', 'error');
    } finally {
      setIsLoading(false);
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
      'Publish Recipe',
      `Publish "${recipe.title}" to your feed?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Publish',
          onPress: async () => {
            const success = await publishRecipe(recipe.id);
            if (success) {
              showBanner('Recipe published! 🎉', 'success');
              await Promise.all([fetchPublished(), refetchDrafts()]);
            } else {
              showBanner('Failed to publish recipe', 'error');
            }
          },
        },
      ]
    );
  };

  const handleDelete = async (recipe: Recipe) => {
    Alert.alert(
      'Delete Recipe',
      `Delete "${recipe.title}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const success = await deleteRecipe(recipe.id);
            if (success) {
              showBanner('Recipe deleted', 'info');
              await Promise.all([fetchPublished(), refetchDrafts()]);
            } else {
              showBanner('Failed to delete recipe', 'error');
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
          steps: item.steps || [],
        }}
        onPress={() => handleRecipePress(item)}
        variant="default"
        showActions={true}
        customActions={
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            {activeTab === 'drafts' && (
              <Button
                variant="primary"
                size="sm"
                onPress={() => handlePublish(item)}
                style={{ flex: 1 }}
              >
                Publish
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              onPress={() => handleDelete(item)}
              style={{ flex: 1 }}
            >
              Delete
            </Button>
          </View>
        }
      />
    </View>
  );

  const renderEmptyState = () => (
    <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 24 }}>
      <EmptyState
        title={activeTab === 'published' ? 'No published recipes' : 'No drafts'}
        description={
          activeTab === 'published'
            ? 'Publish your draft recipes to share them'
            : 'Generate a recipe to get started'
        }
      />
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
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
          My Cookbook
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
            Drafts ({counts.drafts + counts.localPending})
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
            Published ({counts.published})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Recipe List */}
      {currentRecipes.length === 0 ? (
        renderEmptyState()
      ) : (
        <FlatList
          data={currentRecipes}
          renderItem={renderRecipeItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 32 }}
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
    </SafeAreaView>
  );
}

