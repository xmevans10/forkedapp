import React, { useState, useEffect, useCallback } from 'react';
import { View, FlatList, TouchableOpacity, RefreshControl, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Text, EmptyState, ErrorState } from '@components/base';
import { RecipeCard, RecipeModal, RemixModal } from '@components/recipe';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores/authStore';
import { useRecipeStore } from '@stores';
import { searchRecipes, searchLocalRecipes } from '@services/search';
import { GeneratedRecipe } from '@services/recipeGeneration';
import { likeRecipe, unlikeRecipe, saveRecipe, unsaveRecipe } from '@services/recipes';

export default function SearchResultsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { user } = useAuthStore();
  const { 
    savedRecipes, 
    isRecipeInCookbook, 
    toggleLikeRecipe, 
    isRecipeLiked,
    saveRecipeToCookbook,
    removeRecipeFromCookbook 
  } = useRecipeStore();
  
  const { query, type } = useLocalSearchParams<{ query: string; type: 'feed' | 'cookbook' }>();
  
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedRecipe, setSelectedRecipe] = useState<any>(null);
  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false);
  const [isRemixModalOpen, setIsRemixModalOpen] = useState(false);
  const [recipeToRemix, setRecipeToRemix] = useState<any>(null);

  // Perform search based on type
  const performSearch = useCallback(async () => {
    if (!query?.trim()) {
      setSearchResults([]);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      if (type === 'cookbook') {
        // Local search for cookbook
        const results = searchLocalRecipes(savedRecipes, query);
        setSearchResults(results);
      } else {
        // API search for feed
        const { data, error } = await searchRecipes({
          query: query.trim(),
          userId: user?.id,
          limit: 50,
        });

        if (error) {
          console.error('Search error:', error);
          setError('Failed to search recipes');
          setSearchResults([]);
        } else {
          setSearchResults(data || []);
        }
      }
    } catch (err) {
      console.error('Search error:', err);
      setError('Something went wrong while searching');
      setSearchResults([]);
    } finally {
      setIsLoading(false);
    }
  }, [query, type, savedRecipes, user?.id]);

  useEffect(() => {
    performSearch();
  }, [performSearch]);

  const handleRefresh = useCallback(() => {
    performSearch();
  }, [performSearch]);

  const handleRecipePress = (recipe: any) => {
    setSelectedRecipe(recipe);
    setIsBottomSheetOpen(true);
  };

  const handleSaveRecipe = async (recipe: any) => {
    if (!user?.id) {
      return;
    }

    if (type === 'cookbook') {
      // For cookbook search, remove from cookbook
      removeRecipeFromCookbook(recipe.title);
    } else {
      // For feed search, save to cookbook
      const isSaved = isRecipeInCookbook(recipe.title);
      
      // Optimistic update
      if (isSaved) {
        removeRecipeFromCookbook(recipe.title);
      } else {
        saveRecipeToCookbook(recipe);
      }
      
      // Sync with database
      try {
        if (isSaved) {
          await unsaveRecipe(recipe.id, user.id);
        } else {
          await saveRecipe(recipe.id, user.id);
        }
      } catch (error) {
        // Revert on error
        if (isSaved) {
          saveRecipeToCookbook(recipe);
        } else {
          removeRecipeFromCookbook(recipe.title);
        }
        console.error('Error saving recipe:', error);
      }
    }
  };

  const handleLikeRecipe = async (recipe: any) => {
    if (!user?.id || type !== 'feed') {
      return;
    }

    const isLiked = isRecipeLiked(recipe.id);
    
    // Optimistic update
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
    }
  };

  const handleShareRecipe = async (recipe: any) => {
    try {
      await Share.share({
        message: `Check out this recipe: ${recipe.title}`,
        title: recipe.title,
      });
    } catch (error) {
      console.error('Error sharing recipe:', error);
    }
  };

  const handleOpenRemix = () => {
    setRecipeToRemix(selectedRecipe);
    setIsBottomSheetOpen(false);
    setTimeout(() => setIsRemixModalOpen(true), 300);
  };

  const handleCloseBottomSheet = () => {
    setIsBottomSheetOpen(false);
    setSelectedRecipe(null);
  };

  const renderRecipeItem = ({ item }: { item: any }) => {
    if (type === 'cookbook') {
      // Convert GeneratedRecipe to Recipe format for cookbook
      const convertedRecipe = {
        id: item.title,
        title: item.title,
        description: item.description,
        imageUrl: item.imageUrl,
        authorName: 'You',
        author: 'you',
        authorAvatarUrl: undefined,
        prepTime: item.prepTime,
        cookTime: item.cookTime,
        timeMinutes: (item.prepTime || 0) + (item.cookTime || 0),
        servings: item.servings,
        difficulty: 'Medium' as const,
        dietaryTags: item.dietaryTags,
        style: item.style,
      };

      return (
        <View style={{ marginBottom: 16 }}>
          <RecipeCard
            recipe={convertedRecipe}
            onPress={() => handleRecipePress(item)}
            onSave={() => handleSaveRecipe(item)}
            isSaved={true}
            variant="default"
          />
        </View>
      );
    } else {
      // Feed search results
      const recipe = {
        id: item.id,
        title: item.title,
        description: item.description,
        imageUrl: item.image_url,
        authorName: item.author_display_name || item.author_username,
        author: item.author_username,
        authorAvatarUrl: item.author_avatar_url,
        prepTime: item.prep_time,
        cookTime: item.cook_time,
        timeMinutes: (item.prep_time || 0) + (item.cook_time || 0),
        servings: item.servings,
        difficulty: 'Medium' as const,
        dietaryTags: item.dietary_tags,
        style: item.style,
      };

      return (
        <View style={{ marginBottom: 16 }}>
          <RecipeCard
            recipe={recipe}
            onPress={() => handleRecipePress(item)}
            onSave={() => handleSaveRecipe(item)}
            onShare={() => handleShareRecipe(item)}
            onLike={() => handleLikeRecipe(item)}
            isLiked={item.is_liked}
            isSaved={item.is_saved}
            variant="default"
          />
        </View>
      );
    }
  };

  const renderEmptyState = () => {
    if (isLoading) {
      return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Text>Searching...</Text>
        </View>
      );
    }

    if (error) {
      return (
        <ErrorState
          title="Search Failed"
          description={error}
          actionLabel="Try Again"
          onAction={handleRefresh}
        />
      );
    }

    return (
      <EmptyState
        title={`No recipes found for "${query}"`}
        description="Try different keywords or check your spelling"
      />
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 16,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
      }}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={{ marginRight: 16 }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        
        <View style={{ flex: 1 }}>
          <Text size="lg" weight="semibold" style={{ color: colors.text }}>
            Search Results
          </Text>
          <Text size="sm" style={{ color: colors.textSecondary }}>
            {searchResults.length} result{searchResults.length !== 1 ? 's' : ''} for "{query}"
          </Text>
        </View>
      </View>

      {/* Results */}
      {searchResults.length > 0 ? (
        <FlatList
          data={searchResults}
          renderItem={renderRecipeItem}
          keyExtractor={(item, index) => `${item.id || item.title}-${index}`}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isLoading}
              onRefresh={handleRefresh}
              tintColor={colors.accentPrimary}
              colors={[colors.accentPrimary]}
            />
          }
        />
      ) : (
        <View style={{ flex: 1, paddingHorizontal: 20 }}>
          {renderEmptyState()}
        </View>
      )}

      {/* Recipe Modal */}
      <RecipeModal
        recipe={selectedRecipe}
        isOpen={isBottomSheetOpen}
        onClose={handleCloseBottomSheet}
        isInCookbook={type === 'cookbook'}
        onRemix={handleOpenRemix}
      />

      {/* Remix Modal */}
      <RemixModal
        recipe={recipeToRemix}
        isOpen={isRemixModalOpen}
        onClose={() => setIsRemixModalOpen(false)}
        onRemix={() => {}} // Handle remix logic
      />
    </SafeAreaView>
  );
}
