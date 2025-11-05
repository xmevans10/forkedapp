import React, { useState, useEffect, useCallback } from 'react';
import { View, TouchableOpacity, RefreshControl, Share, ScrollView, Platform } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { Text, EmptyState, ErrorState } from '@components/base';
import { RecipeCard, RecipeModal, RemixModal, GeneratingModal } from '@components/recipe';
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
    removeRecipeFromCookbook,
    isGenerating,
    currentRecipe,
    generationProgress
  } = useRecipeStore();
  
  const { query, type } = useLocalSearchParams<{ query: string; type: 'feed' | 'cookbook' }>();
  
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedRecipe, setSelectedRecipe] = useState<any>(null);
  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false);
  const [isRemixModalOpen, setIsRemixModalOpen] = useState(false);
  const [recipeToRemix, setRecipeToRemix] = useState<any>(null);

  // Remix generation tracking
  const [wasGeneratingRemix, setWasGeneratingRemix] = useState(false);

  // Watch for remix generation completion
  useEffect(() => {
    if (wasGeneratingRemix && !isGenerating && currentRecipe) {
      setWasGeneratingRemix(false);
      router.push('/(tabs)/cookbook');
    }
  }, [isGenerating, currentRecipe, wasGeneratingRemix, router]);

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
          setError('failed to search recipes');
          setSearchResults([]);
        } else {
          setSearchResults(data || []);
        }
      }
    } catch (err) {
      console.error('Search error:', err);
      setError('something went wrong while searching');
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
    // Transform database fields to camelCase format expected by RecipeModal
    const mappedRecipe = {
      id: recipe.id,
      title: recipe.title || 'Untitled Recipe',
      description: recipe.description || '',
      caption: recipe.caption || undefined,
      imageUrl: recipe.image_url || undefined,
      authorName: recipe.author_display_name || recipe.author_username || 'Unknown',
      author: recipe.author_username || 'unknown',
      authorAvatarUrl: recipe.author_avatar_url,
      prepTime: recipe.prep_time,
      cookTime: recipe.cook_time,
      servings: recipe.servings,
      style: recipe.style,
      dietaryTags: recipe.dietary_tags || [],
      difficulty: recipe.difficulty,
      // Transform snake_case to camelCase for metadata fields
      mealType: typeof recipe.meal_type === 'string' ? recipe.meal_type : undefined,
      spiceLevel: typeof recipe.spice_level === 'string' ? recipe.spice_level : undefined,
      courseType: typeof recipe.course_type === 'string' ? recipe.course_type : undefined,
      customTags: Array.isArray(recipe.custom_tags) ? recipe.custom_tags : [],
      // Include other fields that might be needed
      ingredients: recipe.ingredients || [],
      steps: recipe.steps || [],
      prompt: recipe.prompt,
      remixes_count: recipe.remixes_count,
      ...recipe // Include all other fields
    };
    
    setSelectedRecipe(mappedRecipe);
    setIsBottomSheetOpen(true);
  };

  const handleSaveRecipe = async (recipe: any) => {
    if (!user?.id) {
      return;
    }

    if (type === 'cookbook') {
      // For cookbook search, remove from cookbook
      const key = recipe.db_id || recipe.id || recipe.temp_id || recipe.title;
      removeRecipeFromCookbook(key);
    } else {
      // For feed search, save to cookbook
      const key = recipe.id;
      const isSaved = isRecipeInCookbook(key);
      
      // Optimistic update
      if (isSaved) {
        removeRecipeFromCookbook(key);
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
          removeRecipeFromCookbook(key);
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
        const shareText = `Check out this recipe: ${recipe.title}\n\nBy ${recipe.authorName || 'Forked Chef'} (@${recipe.author || 'forked'})`;
        await Share.share({
          message: `${shareText}\n\n${shareUrl}`,
          title: recipe.title,
        });
      }
    } catch (error) {
      console.error('Error sharing recipe:', error);
    }
  };

  const handleOpenRemix = () => {
    setRecipeToRemix(selectedRecipe);
    setIsBottomSheetOpen(false);
    setTimeout(() => setIsRemixModalOpen(true), 300);
  };

  const handleRemixSubmit = async (changes: string) => {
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

    // Start remix generation
    setWasGeneratingRemix(true);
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
      setWasGeneratingRemix(false);
    }
  };

  const handleCloseBottomSheet = () => {
    setIsBottomSheetOpen(false);
    setSelectedRecipe(null);
  };

  const renderRecipeItem = ({ item, index }: { item: any; index?: number }) => {
    if (type === 'cookbook') {
      // Convert GeneratedRecipe to Recipe format for cookbook
      const id = item.db_id || item.id || item.temp_id || item.title;
      const convertedRecipe = {
        id,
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
            index={index}
            onPress={() => handleRecipePress(item)}
            onSave={() => handleSaveRecipe(item)}
            onRemix={() => handleOpenRemix()}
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
            index={index}
            onPress={() => handleRecipePress(item)}
            onSave={() => handleSaveRecipe(item)}
            onShare={() => handleShareRecipe(item)}
            onLike={() => handleLikeRecipe(item)}
            onRemix={() => handleOpenRemix()}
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
          <Text>searching...</Text>
        </View>
      );
    }

    if (error) {
      return (
        <ErrorState
          title="search failed"
          description={error}
          actionLabel="try again"
          onAction={handleRefresh}
        />
      );
    }

    return (
      <EmptyState
        title={`no recipes found for "${query}"`}
        description="try different keywords or check your spelling"
      />
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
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
            search results
          </Text>
          <Text size="sm" style={{ color: colors.textSecondary }}>
            {searchResults.length} result{searchResults.length !== 1 ? 's' : ''} for "{query}"
          </Text>
        </View>
      </View>

      {/* Results */}
      {searchResults.length > 0 ? (
        <FlashList
          data={searchResults}
          estimatedItemSize={400}
          renderItem={({ item, index }) => (
            <View style={{ marginBottom: 16 }}>
              {renderRecipeItem({ item, index })}
            </View>
          )}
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
        visible={isRemixModalOpen}
        onClose={() => setIsRemixModalOpen(false)}
        onSubmit={handleRemixSubmit}
      />

      {/* Generating Modal */}
      <GeneratingModal
        isVisible={wasGeneratingRemix || isGenerating}
        progress={generationProgress}
      />
    </SafeAreaView>
  );
}
