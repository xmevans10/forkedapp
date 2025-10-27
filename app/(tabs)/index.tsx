import { useState, useEffect, useCallback, useRef } from 'react';
import { View, Share, Alert, TouchableOpacity } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text, EmptyState } from '@components/base';
import { RemixModal, RecipeCard } from '@components/recipe';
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
  
  // Impression tracking
  const impressionTimeoutRef = useRef<number | null>(null);
  const viewedItemsRef = useRef<Set<string>>(new Set());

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

  // Impression tracking with debounce
  const handleViewableItemsChanged = useCallback(({ viewableItems }: any) => {
    if (impressionTimeoutRef.current) {
      clearTimeout(impressionTimeoutRef.current);
    }
    
    impressionTimeoutRef.current = setTimeout(() => {
      const newViewedItems = new Set<string>();
      
      viewableItems.forEach((item: any) => {
        if (item.isViewable && item.item?.id) {
          newViewedItems.add(item.item.id);
          
          // Track impression if not already viewed
          if (!viewedItemsRef.current.has(item.item.id)) {
            logTelemetry('recipe_impression', {
              recipe_id: item.item.id,
              recipe_title: item.item.title,
              tab: activeTab,
              user_id: user?.id,
            });
          }
        }
      });
      
      // Update viewed items set
      viewedItemsRef.current = newViewedItems;
    }, 500); // 500ms debounce
  }, [activeTab, user?.id]);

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
    router.push(`/recipe/${recipe.id}`);
  };


  const handleSaveRecipe = async (recipe: any) => {
    if (!user?.id) {
      Alert.alert('hey there!', 'please log in to save recipes');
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
        Alert.alert('removed', 'recipe removed from your cookbook ✨');
      } else {
        await saveRecipe(recipe.id, user.id);
        Alert.alert('saved!', 'recipe saved to your cookbook 🎉');
      }
    } catch (error) {
      // Revert on error
      if (isSaved) {
        saveRecipeToCookbook(recipe);
      } else {
        removeRecipeFromCookbook(recipe.title);
      }
      console.error('Error saving recipe:', error);
      Alert.alert('oops!', 'couldn\'t save that recipe. try again?');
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
      Alert.alert('hey there!', 'please log in to like recipes');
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
      Alert.alert('oops!', 'couldn\'t update that like. try again?');
    }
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
    const remixPrompt = `Create a new recipe based on "${recipeToRemix.title}" with these modifications: ${changes}. 

Original recipe details:
- Description: ${recipeToRemix.description || 'No description'}
- Style: ${recipeToRemix.style || recipeToRemix.cuisine || 'comfort'}
- Ingredients: ${ingredientsText}
- Steps: ${stepsText}

Generate a simple title following the pattern "Remixed [new item]" (e.g., "Remixed Gelato Sundae" for gelato version of sundae). Keep the same general structure but apply the requested changes.`;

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
            following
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
            for you
          </Text>
        </TouchableOpacity>
      </View>
      
      {/* Feed Content */}
      {activeTab === 'following' ? (
        <View style={{ flex: 1, paddingHorizontal: 24 }}>
          <EmptyState
            title="no recipes from folks you follow yet"
            description="follow some creators and their recipes will show up here ✨"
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
    <FlashList
      data={feedRecipes}
      estimatedItemSize={400}
      onViewableItemsChanged={handleViewableItemsChanged}
      viewabilityConfig={{
        itemVisiblePercentThreshold: 50,
        minimumViewTime: 500,
      }}
      renderItem={({ item, index }) => {
        // Map database fields to RecipeCard expected format
        const mappedRecipe = {
          id: item.id,
          title: item.title || 'Untitled Recipe',
          description: item.description || '',
          caption: item.caption || undefined, // New metadata field
          imageUrl: item.image_url || undefined, // Convert null to undefined for optional field
          authorName: item.author_display_name || item.author_username || 'Unknown',
          author: item.author_username || 'unknown',
          authorAvatarUrl: item.author_avatar_url,
          prepTime: item.prep_time,
          cookTime: item.cook_time,
          servings: item.servings,
          style: item.style,
          dietaryTags: item.dietary_tags || [],
          difficulty: item.difficulty,
          remixedFromId: item.remixed_from_id,
          remixedFromTitle: item.remixed_from_title,
          remixesCount: item.remixes_count,
          // New metadata fields - ensure they're strings or undefined
          mealType: typeof item.meal_type === 'string' ? item.meal_type : undefined,
          spiceLevel: typeof item.spice_level === 'string' ? item.spice_level : undefined,
          courseType: typeof item.course_type === 'string' ? item.course_type : undefined,
          customTags: Array.isArray(item.custom_tags) ? item.custom_tags : [],
          ...item // Include all other fields
        };

        return (
          <RecipeCard 
            recipe={mappedRecipe} 
            index={index}
            onPress={() => handleRecipePress(mappedRecipe)}
            onSave={() => handleSaveRecipe(mappedRecipe)}
            onShare={() => handleShareRecipe(mappedRecipe)}
            onLike={() => handleLikeRecipe(mappedRecipe)}
            onRemix={() => {
              setRecipeToRemix(mappedRecipe);
              setIsRemixModalOpen(true);
            }}
            isLiked={isRecipeLiked(mappedRecipe.id)}
            isSaved={isRecipeInCookbook(mappedRecipe.title)}
          />
        );
      }}
      keyExtractor={(item) => item.id}
      contentContainerStyle={{ paddingTop: 8, paddingBottom: 8 }}
      showsVerticalScrollIndicator={false}
      refreshing={isLoadingFeed}
      onRefresh={loadFeedData}
      onEndReached={loadMoreRecipes}
      onEndReachedThreshold={0.5}
      ListFooterComponent={() => {
        if (isLoadingMore) {
          return (
            <View style={{ paddingVertical: 20, alignItems: 'center' }}>
              <Text size="sm" style={{ color: colors.textSecondary }}>loading more deliciousness...</Text>
            </View>
          );
        }
        if (!hasMoreRecipes && feedRecipes.length > 0) {
          return (
            <View style={{ paddingVertical: 20, alignItems: 'center' }}>
              <Text size="sm" style={{ color: colors.textSecondary }}>you've seen it all! 🎉</Text>
            </View>
          );
        }
        return null;
      }}
    />
      )}


      {/* Remix Modal */}
      <RemixModal
        visible={isRemixModalOpen}
        onClose={() => setIsRemixModalOpen(false)}
        onSubmit={handleRemix}
        recipe={recipeToRemix}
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
