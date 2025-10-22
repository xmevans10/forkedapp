import { useState, useEffect } from 'react';
import { View, FlatList, Share, Alert, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text, EmptyState } from '@components/base';
import { RecipeModal, RemixModal, RecipeCard } from '@components/recipe';
import { SearchModal } from '@components/search';
import { useTheme } from '@contexts';
import { useRecipeStore } from '@stores';
import { useAuthStore } from '@stores/authStore';
import { useSocialStore } from '@stores/socialStore';
import { useRouter } from 'expo-router';
import { getRecipeFeed, getFollowingFeed, likeRecipe, unlikeRecipe, saveRecipe, unsaveRecipe } from '@services/recipes';
import { logTelemetry } from '@utils/telemetry';
import { safeArray } from '@utils/validation';

// Seed recipes removed - app now shows empty state when no recipes exist

export default function FeedScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { user } = useAuthStore();
  const { loadFollowing } = useSocialStore();
  const [activeTab, setActiveTab] = useState<'following' | 'foryou'>('foryou');
  const [selectedRecipe, setSelectedRecipe] = useState<any>(null);
  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false);
  const [isRemixModalOpen, setIsRemixModalOpen] = useState(false);
  const [recipeToRemix, setRecipeToRemix] = useState<any>(null);
  
  // Search modal state
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  
  // Feed data state
  const [feedRecipes, setFeedRecipes] = useState<any[]>([]);
  const [isLoadingFeed, setIsLoadingFeed] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMoreRecipes, setHasMoreRecipes] = useState(true);
  const [currentOffset, setCurrentOffset] = useState(0);
  const RECIPES_PER_PAGE = 20;
  
  const { saveRecipeToCookbook, removeRecipeFromCookbook, isRecipeInCookbook, toggleLikeRecipe, isRecipeLiked } = useRecipeStore();

  // Load following data when user changes
  useEffect(() => {
    if (user?.id) {
      loadFollowing(user.id);
    }
  }, [user?.id]);

  // Load feed data
  useEffect(() => {
    loadFeedData();
  }, [activeTab, user]);

    const loadFeedData = async (refresh = true) => {
      setIsLoadingFeed(true);
      if (refresh) {
        setCurrentOffset(0);
        setHasMoreRecipes(true);
      }
      
      try {
        if (activeTab === 'foryou') {
          // Load public recipes from database
          const recipes = await getRecipeFeed(user?.id, RECIPES_PER_PAGE, 0);
          if (recipes.length > 0) {
            setFeedRecipes(recipes);
            setHasMoreRecipes(recipes.length === RECIPES_PER_PAGE);
          } else {
            // Show empty state when no recipes exist
            setFeedRecipes([]);
            setHasMoreRecipes(false);
          }
        } else {
          // Following tab - load recipes from followed users
          if (user?.id) {
            const recipes = await getFollowingFeed(user.id, RECIPES_PER_PAGE, 0);
            setFeedRecipes(recipes);
            setHasMoreRecipes(recipes.length === RECIPES_PER_PAGE);
          } else {
            setFeedRecipes([]);
            setHasMoreRecipes(false);
          }
        }
      } catch (error) {
        console.error('Error loading feed:', error);
        // Show empty state on error for "For You" tab
        if (activeTab === 'foryou') {
          setFeedRecipes([]);
          setHasMoreRecipes(false);
        } else {
          setFeedRecipes([]);
          setHasMoreRecipes(false);
        }
      } finally {
        setIsLoadingFeed(false);
      }
    };

    const loadMoreRecipes = async () => {
      if (isLoadingMore || !hasMoreRecipes) return;
      
      setIsLoadingMore(true);
      const nextOffset = currentOffset + RECIPES_PER_PAGE;
      
      try {
        let moreRecipes: any[] = [];
        
        if (activeTab === 'foryou') {
          moreRecipes = await getRecipeFeed(user?.id, RECIPES_PER_PAGE, nextOffset);
        } else if (user?.id) {
          moreRecipes = await getFollowingFeed(user.id, RECIPES_PER_PAGE, nextOffset);
        }
        
        if (moreRecipes.length > 0) {
          setFeedRecipes(prev => [...prev, ...moreRecipes]);
          setCurrentOffset(nextOffset);
          setHasMoreRecipes(moreRecipes.length === RECIPES_PER_PAGE);
        } else {
          setHasMoreRecipes(false);
        }
      } catch (error) {
        console.error('Error loading more recipes:', error);
        setHasMoreRecipes(false);
      } finally {
        setIsLoadingMore(false);
      }
    };

  const handleRecipePress = (recipe: any) => {
    // Seed recipes are already in the correct format
    setSelectedRecipe(recipe);
    setIsBottomSheetOpen(true);
  };

  const handleCloseBottomSheet = () => {
    setIsBottomSheetOpen(false);
    setTimeout(() => setSelectedRecipe(null), 300); // Clear after animation
  };

  const handleSaveRecipe = async (recipe: any) => {
    if (!user?.id) {
      Alert.alert('Login Required', 'Please log in to save recipes');
      return;
    }

    const isSaved = isRecipeInCookbook(recipe.title);
    
    // Optimistic update - update local state first
    if (isSaved) {
      removeRecipeFromCookbook(recipe.title);
    } else {
      saveRecipeToCookbook(recipe);
    }
    
    // Sync with database
    try {
      if (isSaved) {
        await unsaveRecipe(recipe.id, user.id);
        Alert.alert('Removed', 'Recipe removed from your cookbook');
      } else {
        await saveRecipe(recipe.id, user.id);
        Alert.alert('Saved!', 'Recipe saved to your cookbook');
      }
    } catch (error) {
      // Revert on error
      if (isSaved) {
        saveRecipeToCookbook(recipe);
      } else {
        removeRecipeFromCookbook(recipe.title);
      }
      console.error('Error saving recipe:', error);
      Alert.alert('Error', 'Failed to save recipe. Please try again.');
    }
  };

  const handleShareRecipe = async (recipe: any) => {
    try {
      await Share.share({
        message: `Check out this recipe: ${recipe.title}\n\nBy ${recipe.authorName} (@${recipe.author})`,
        title: recipe.title,
      });
    } catch (error) {
      console.error('Share failed:', error);
    }
  };


  const handleLikeRecipe = async (recipe: any) => {
    if (!user?.id) {
      Alert.alert('Login Required', 'Please log in to like recipes');
      return;
    }

    const isLiked = isRecipeLiked(recipe.id);
    
    // Optimistic update - update local state first
    toggleLikeRecipe(recipe.id);
    
    // Sync with database
    try {
      if (isLiked) {
        await unlikeRecipe(recipe.id, user.id);
      } else {
        await likeRecipe(recipe.id, user.id);
      }
    } catch (error) {
      // Revert on error
      toggleLikeRecipe(recipe.id);
      console.error('Error liking recipe:', error);
      Alert.alert('Error', 'Failed to update like status. Please try again.');
    }
  };


  const handleOpenRemix = () => {
    setRecipeToRemix(selectedRecipe);
    setIsBottomSheetOpen(false);
    setTimeout(() => setIsRemixModalOpen(true), 300);
  };

  const handleRemix = async (changes: string) => {
    if (!recipeToRemix) return;

    // Safely format ingredients and steps (they may not be loaded in feed)
    const ingredientList = safeArray(recipeToRemix.ingredients).map((i: any) => {
      if (typeof i === 'string') return i;
      const amount = i?.amount || '';
      const unit = i?.unit || '';
      const name = i?.name || i?.item || '';
      return [amount, unit, name].filter(Boolean).join(' ').trim();
    }).filter(Boolean);

    const stepList = safeArray(recipeToRemix.steps).map((s: any) =>
      typeof s === 'string' ? s : (s?.instruction || s?.text || '')
    ).filter(Boolean);

    const ingredientsText = ingredientList.length > 0 ? ingredientList.join(', ') : 'Not specified';
    const stepsText = stepList.length > 0 ? stepList.join('. ') : 'Not specified';

    // Build remix prompt with original recipe context
    const remixPrompt = `Take this recipe: "${recipeToRemix.title}" and modify it based on these changes: ${changes}. 
    
Original recipe details:
- Description: ${recipeToRemix.description || 'No description'}
- Style: ${recipeToRemix.style || recipeToRemix.cuisine || 'comfort'}
- Ingredients: ${ingredientsText}
- Steps: ${stepsText}

Keep the same general structure but apply the requested changes.`;

    // Log telemetry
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
          forked
        </Text>
        
        <TouchableOpacity
          onPress={() => setIsSearchModalOpen(true)}
          style={{
            padding: 8,
          }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="search" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>
      
      {/* Tabs */}
      <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <TouchableOpacity
          style={{
            flex: 1,
            paddingVertical: 12,
            alignItems: 'center',
            borderBottomWidth: activeTab === 'following' ? 2 : 0,
            borderBottomColor: colors.accentPrimary,
          }}
          onPress={() => setActiveTab('following')}
          activeOpacity={0.7}
        >
          <Text 
            size="base" 
            weight={activeTab === 'following' ? 'bold' : 'regular'}
            style={{ color: activeTab === 'following' ? colors.text : colors.textSecondary }}
          >
            Following
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={{
            flex: 1,
            paddingVertical: 12,
            alignItems: 'center',
            borderBottomWidth: activeTab === 'foryou' ? 2 : 0,
            borderBottomColor: colors.accentPrimary,
          }}
          onPress={() => setActiveTab('foryou')}
          activeOpacity={0.7}
        >
          <Text 
            size="base" 
            weight={activeTab === 'foryou' ? 'bold' : 'regular'}
            style={{ color: activeTab === 'foryou' ? colors.text : colors.textSecondary }}
          >
            For You
          </Text>
        </TouchableOpacity>
      </View>
      
      {/* Feed Content */}
      {activeTab === 'following' ? (
        <View style={{ flex: 1, paddingHorizontal: 24 }}>
          <EmptyState
            title="No recipes from people you follow"
            description="Follow other creators to see their recipes here"
          />
        </View>
      ) : feedRecipes.length === 0 && !isLoadingFeed ? (
        <View style={{ flex: 1, paddingHorizontal: 24 }}>
          <EmptyState
            icon={() => <Ionicons name="restaurant-outline" size={64} color={colors.textTertiary} />}
            title="No recipes yet"
            description="Start creating amazing recipes to share with the community"
            actionLabel="create a recipe"
            onAction={() => router.push('/(tabs)/create')}
          />
        </View>
      ) : (
    <FlatList
      data={feedRecipes}
      renderItem={({ item }) => {
        // Map database fields to RecipeCard expected format
        const mappedRecipe = {
          id: item.id,
          title: item.title,
          description: item.description,
          imageUrl: item.image_url,
          authorName: item.author_display_name || item.author_username,
          author: item.author_username,
          authorAvatarUrl: item.author_avatar_url,
          prepTime: item.prep_time,
          cookTime: item.cook_time,
          servings: item.servings,
          style: item.style,
          dietaryTags: item.dietary_tags,
          difficulty: item.difficulty,
          ...item // Include all other fields
        };

        return (
          <RecipeCard 
            recipe={mappedRecipe} 
            onPress={() => handleRecipePress(mappedRecipe)}
            onSave={() => handleSaveRecipe(mappedRecipe)}
            onShare={() => handleShareRecipe(mappedRecipe)}
            onLike={() => handleLikeRecipe(mappedRecipe)}
            isLiked={isRecipeLiked(mappedRecipe.id)}
            isSaved={isRecipeInCookbook(mappedRecipe.title)}
          />
        );
      }}
      keyExtractor={(item) => item.id}
      contentContainerStyle={{ paddingTop: 8, paddingBottom: 32 }}
      showsVerticalScrollIndicator={false}
      refreshing={isLoadingFeed}
      onRefresh={loadFeedData}
      onEndReached={loadMoreRecipes}
      onEndReachedThreshold={0.5}
      ListFooterComponent={() => {
        if (isLoadingMore) {
          return (
            <View style={{ paddingVertical: 20, alignItems: 'center' }}>
              <Text size="sm" style={{ color: colors.textSecondary }}>Loading more recipes...</Text>
            </View>
          );
        }
        if (!hasMoreRecipes && feedRecipes.length > 0) {
          return (
            <View style={{ paddingVertical: 20, alignItems: 'center' }}>
              <Text size="sm" style={{ color: colors.textSecondary }}>You've reached the end!</Text>
            </View>
          );
        }
        return null;
      }}
    />
      )}

      {/* Recipe Modal */}
      <RecipeModal
        recipe={selectedRecipe}
        isOpen={isBottomSheetOpen}
        onClose={handleCloseBottomSheet}
        isInCookbook={selectedRecipe ? isRecipeInCookbook(selectedRecipe.title) : false}
        onRemix={handleOpenRemix}
      />

      {/* Remix Modal */}
      <RemixModal
        recipe={recipeToRemix}
        isOpen={isRemixModalOpen}
        onClose={() => setIsRemixModalOpen(false)}
        onRemix={handleRemix}
      />

      {/* Search Modal */}
      <SearchModal
        isVisible={isSearchModalOpen}
        onClose={() => setIsSearchModalOpen(false)}
        placeholder="Search recipes..."
        searchType="feed"
      />
    </SafeAreaView>
  );
}
