import { useState, useEffect } from 'react';
import { View, ScrollView, TouchableOpacity, Share, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, Avatar, Skeleton } from '@components/base';
import { RecipeModal, RemixModal } from '@components/recipe';
import { UpgradeCTA } from '@components/billing';
import { useTheme } from '@contexts';
import { useAuthStore, useRecipeStore } from '@stores';
import { useBillingStore } from '@stores/billingStore';
import { getUserStats, getUserRecipes, type UserStats } from '@services/user';
import { getSavedRecipes, likeRecipe, unlikeRecipe, saveRecipe, unsaveRecipe, deleteRecipe } from '@services/recipes';
import { supabase } from '@services/supabase';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useRecipeCounts } from '@hooks';

export default function ProfileScreen() {
  const { colors } = useTheme();
  const { user } = useAuthStore();
  const { savedRecipes, likedRecipeIds, saveRecipeToCookbook, removeRecipeFromCookbook, isRecipeInCookbook, toggleLikeRecipe, isRecipeLiked } = useRecipeStore();
  const { entitlement, usage, fetchEntitlement, fetchUsage, showPaywall } = useBillingStore();
  const [activeTab, setActiveTab] = useState<'recipes' | 'liked'>('recipes');
  
  // Supabase stats and recipes
  const [stats, setStats] = useState<UserStats | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const [userCreatedRecipes, setUserCreatedRecipes] = useState<any[]>([]);
  const [userSavedRecipes, setUserSavedRecipes] = useState<any[]>([]);
  const [isLoadingRecipes, setIsLoadingRecipes] = useState(false);
  
  // Recipe modal state
  const [selectedRecipe, setSelectedRecipe] = useState<any>(null);
  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false);
  const [isRemixModalOpen, setIsRemixModalOpen] = useState(false);
  const [recipeToRemix, setRecipeToRemix] = useState<any>(null);

  // Load user recipes, stats, and billing data
  const loadUserData = async () => {
    if (!user?.id) {
      setIsLoadingStats(false);
      setIsLoadingRecipes(false);
      return;
    }

    // Fetch billing data
    fetchEntitlement(user.id);
    fetchUsage(user.id);

    setIsLoadingStats(true);
    setIsLoadingRecipes(true);

    try {
      // Fetch stats
      const { data: statsData, error: statsError } = await getUserStats(user.id);
      if (statsError) {
        console.error('Error fetching stats:', statsError);
      } else if (statsData) {
        setStats(statsData);
      }

      // Fetch user's PUBLISHED recipes only (match counts.published)
      // Purpose: Selective columns for performance
      const { data, error } = await supabase
        .from('recipes')
        .select('id, title, description, image_url, style, difficulty, dietary_tags, prep_time, cook_time, servings, is_public, created_at, ingredients, steps, prompt, user_id')
        .eq('user_id', user.id)
        .eq('is_public', true)  // CRITICAL: Only published, matches counts.published
        .order('created_at', { ascending: false })
        .range(0, 49);  // Limit for performance
      
      if (error) {
        console.error('Error fetching created recipes:', error);
      } else if (data) {
        setUserCreatedRecipes(data);
      }

      // Fetch user's saved recipes
      const savedRecipesData = await getSavedRecipes(user.id);
      if (savedRecipesData) {
        setUserSavedRecipes(savedRecipesData);
      }

    } catch (error) {
      console.error('Error loading user data:', error);
    } finally {
      setIsLoadingStats(false);
      setIsLoadingRecipes(false);
    }
  };

  // Fetch stats and recipes from Supabase
  useEffect(() => {
    loadUserData();
  }, [user?.id]);

  // Use unified counting logic
  const { counts, loading: countsLoading, error: countsError } = useRecipeCounts(user?.id);

  // Use Supabase stats when available, fallback to local
  const likesCount = stats?.totalLikes ?? userSavedRecipes.length;
  const followingCount = stats?.followingCount ?? 0;

  const handleRecipePress = (recipe: any) => {
    // Map database recipe to expected format
    const mappedRecipe = {
      id: recipe.id,
      title: recipe.title,
      description: recipe.description,
      imageUrl: recipe.image_url,
      authorName: user?.display_name || user?.username || 'You',
      author: user?.username || 'you',
      authorAvatarUrl: user?.avatar_url,
      prepTime: recipe.prep_time || 0,
      cookTime: recipe.cook_time || 0,
      servings: recipe.servings || 4,
      style: recipe.style || '',
      dietaryTags: recipe.dietary_tags || [],
      difficulty: recipe.difficulty || 'medium',
      ingredients: recipe.ingredients || [],
      steps: recipe.steps || [],
      prompt: recipe.prompt,
    };
    setSelectedRecipe(mappedRecipe);
    setIsBottomSheetOpen(true);
  };

  const handleCloseBottomSheet = () => {
    setIsBottomSheetOpen(false);
    setTimeout(() => setSelectedRecipe(null), 300);
  };

  const handleOpenRemix = () => {
    setRecipeToRemix(selectedRecipe);
    setIsBottomSheetOpen(false);
    setTimeout(() => setIsRemixModalOpen(true), 300);
  };

  const handleRemix = async (changes: string) => {
    if (!recipeToRemix) return;

    // Safely format ingredients and steps (they may not be loaded in feed)
    const ingredientsText = recipeToRemix.ingredients?.map((i: any) => 
      `${i.amount || ''} ${i.name || i.item || ''}`
    ).join(', ') || 'Not specified';
    
    const stepsText = recipeToRemix.steps?.map((s: any) => 
      s.instruction || s
    ).join('. ') || 'Not specified';

    // Build remix prompt with original recipe context
    const remixPrompt = `Take this recipe: "${recipeToRemix.title}" and modify it based on these changes: ${changes}. 
    
Original recipe details:
- Description: ${recipeToRemix.description || 'No description'}
- Style: ${recipeToRemix.style || recipeToRemix.cuisine || 'comfort'}
- Ingredients: ${ingredientsText}
- Steps: ${stepsText}

Keep the same general structure but apply the requested changes.`;

    // Log telemetry
    const { logTelemetry } = await import('@utils/telemetry');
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

  const handleDeleteRecipe = (recipe: any) => {
    if (!recipe?.id) {
      Alert.alert('Error', 'Cannot delete this recipe.');
      return;
    }

    Alert.alert(
      'Delete Recipe',
      `Are you sure you want to delete "${recipe.title}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const success = await deleteRecipe(recipe.id);
              if (success) {
                Alert.alert('Deleted', 'Recipe deleted successfully');
                // Refresh the list
                await loadUserData();
              } else {
                Alert.alert('Error', 'Failed to delete recipe. Please try again.');
              }
            } catch (error) {
              console.error('Error deleting recipe:', error);
              Alert.alert('Error', 'Failed to delete recipe. Please try again.');
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16 }}>
          <Text size="xxl" weight="bold" style={{ color: colors.text }}>
            Profile
          </Text>
          <TouchableOpacity
            onPress={() => router.push('/settings')}
            style={{ padding: 8 }}
          >
            <Ionicons name="settings-outline" size={24} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* User Info - Centered Layout */}
        <View style={{ alignItems: 'center', paddingHorizontal: 20, paddingBottom: 20 }}>
          <Avatar size="lg" />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 }}>
            <Text size="lg" weight="bold" style={{ color: colors.text, textAlign: 'center' }}>
              {user?.display_name || 'User'}
            </Text>
            {entitlement && entitlement.tier !== 'free' && (
              <View style={{ 
                backgroundColor: entitlement.tier === 'plus' ? '#8B5CF6' : '#F59E0B',
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 10,
              }}>
                <Text size="xs" weight="bold" style={{ color: '#FFFFFF' }}>
                  {entitlement.tier === 'plus' ? 'Plus' : 'Pro'}
                </Text>
              </View>
            )}
          </View>
          <Text size="sm" style={{ color: colors.textSecondary, marginBottom: 8 }}>
            @{user?.username || 'username'}
          </Text>
          
          {/* Bio */}
          {user?.bio && (
            <Text size="sm" style={{ color: colors.text, textAlign: 'center', marginBottom: 16, paddingHorizontal: 20 }}>
              {user.bio}
            </Text>
          )}

          {/* Centered Stats */}
          {isLoadingStats ? (
            <View style={{ flexDirection: 'row', gap: 24 }}>
              <View style={{ alignItems: 'center' }}>
                <View style={{ marginBottom: 4 }}>
                  <Skeleton width={32} height={20} />
                </View>
                <Text size="xs" style={{ color: colors.textSecondary }}>Recipes</Text>
              </View>
              <View style={{ alignItems: 'center' }}>
                <View style={{ marginBottom: 4 }}>
                  <Skeleton width={32} height={20} />
                </View>
                <Text size="xs" style={{ color: colors.textSecondary }}>Likes</Text>
              </View>
              <View style={{ alignItems: 'center' }}>
                <View style={{ marginBottom: 4 }}>
                  <Skeleton width={32} height={20} />
                </View>
                <Text size="xs" style={{ color: colors.textSecondary }}>Following</Text>
              </View>
            </View>
          ) : (
            <View style={{ flexDirection: 'row', gap: 24 }}>
              <View style={{ alignItems: 'center' }}>
                {countsError ? (
                  <Text size="sm" weight="bold" style={{ color: colors.error }}>--</Text>
                ) : (
                  <Text size="sm" weight="bold" style={{ color: colors.text }}>{counts.total}</Text>
                )}
                <Text size="xs" style={{ color: colors.textSecondary }}>Recipes</Text>
              </View>
              <TouchableOpacity
                style={{ alignItems: 'center' }}
                onPress={() => router.push(`/followers-following/${user?.id}?tab=followers`)}
              >
                <Text size="sm" weight="bold" style={{ color: colors.text }}>{stats?.followersCount ?? 0}</Text>
                <Text size="xs" style={{ color: colors.textSecondary }}>Followers</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ alignItems: 'center' }}
                onPress={() => router.push(`/followers-following/${user?.id}?tab=following`)}
              >
                <Text size="sm" weight="bold" style={{ color: colors.text }}>{followingCount}</Text>
                <Text size="xs" style={{ color: colors.textSecondary }}>Following</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Upgrade CTA - Show when approaching limits on free tier */}
        {entitlement && usage && entitlement.tier === 'free' && (
          (() => {
            const recipesPercentage = (usage.recipes_used / entitlement.recipes_quota) * 100;
            const imagesPercentage = (usage.images_used / entitlement.images_quota) * 100;
            const showCTA = recipesPercentage > 70 || imagesPercentage > 70;
            
            if (!showCTA) return null;
            
            return (
              <View style={{ paddingHorizontal: 20, marginBottom: 16 }}>
                <UpgradeCTA
                  variant="approaching-limit"
                  currentUsage={usage}
                  onUpgrade={() => showPaywall()}
                  onDismiss={() => {}}
                />
              </View>
            );
          })()
        )}

        {/* Compact Tabs */}
        <View style={{ flexDirection: 'row', paddingHorizontal: 20, marginBottom: 16 }}>
          <TouchableOpacity
            style={{
              flex: 1,
              paddingVertical: 10,
              alignItems: 'center',
              backgroundColor: activeTab === 'recipes' ? colors.accentPrimary : colors.backgroundSecondary,
              borderRadius: 6,
              marginRight: 4,
            }}
            onPress={() => setActiveTab('recipes')}
          >
            <Text
              size="xs"
              weight="bold"
              style={{
                color: activeTab === 'recipes' ? '#FFFFFF' : colors.textSecondary,
              }}
            >
              My Recipes ({counts.published})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={{
              flex: 1,
              paddingVertical: 10,
              alignItems: 'center',
              backgroundColor: activeTab === 'liked' ? colors.accentPrimary : colors.backgroundSecondary,
              borderRadius: 6,
              marginLeft: 4,
            }}
            onPress={() => setActiveTab('liked')}
          >
            <Text
              size="xs"
              weight="bold"
              style={{
                color: activeTab === 'liked' ? '#FFFFFF' : colors.textSecondary,
              }}
            >
              Liked ({likesCount})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Compact Recipe List */}
        {isLoadingRecipes ? (
          <View style={{ alignItems: 'center', paddingHorizontal: 20, paddingVertical: 40 }}>
            <Skeleton width={200} height={20} />
            <Skeleton width={150} height={16} style={{ marginTop: 8 }} />
          </View>
        ) : counts.published === 0 && activeTab === 'recipes' ? (
          <View style={{ alignItems: 'center', paddingHorizontal: 20, paddingVertical: 40 }}>
            <Ionicons name="restaurant-outline" size={48} color={colors.textSecondary} />
            <Text size="sm" style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 12 }}>
              No recipes yet
            </Text>
            <Text size="xs" style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 4 }}>
              Create your first recipe to get started!
            </Text>
          </View>
        ) : likesCount === 0 && activeTab === 'liked' ? (
          <View style={{ alignItems: 'center', paddingHorizontal: 20, paddingVertical: 40 }}>
            <Ionicons name="heart-outline" size={48} color={colors.textSecondary} />
            <Text size="sm" style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 12 }}>
              No saved recipes yet
            </Text>
            <Text size="xs" style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 4 }}>
              Save recipes to see them here!
            </Text>
          </View>
        ) : (
          <View style={{ paddingHorizontal: 20 }}>
            {(activeTab === 'recipes' ? userCreatedRecipes : userSavedRecipes).map((item, index) => (
              <TouchableOpacity 
                key={`${activeTab}-${item.title}-${index}`} 
                style={{ marginBottom: 12 }}
                onPress={() => handleRecipePress(item)}
                onLongPress={() => activeTab === 'recipes' ? handleDeleteRecipe(item) : undefined}
                activeOpacity={0.7}
              >
                <View style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  padding: 12,
                  backgroundColor: colors.backgroundSecondary,
                  borderRadius: 8,
                }}>
                  <View style={{
                    width: 40,
                    height: 40,
                    backgroundColor: colors.background,
                    borderRadius: 6,
                    justifyContent: 'center',
                    alignItems: 'center',
                    marginRight: 12,
                  }}>
                    <Ionicons
                      name={activeTab === 'liked' ? "heart" : "restaurant"}
                      size={18}
                      color={activeTab === 'liked' ? colors.accentPrimary : colors.textSecondary}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text size="xs" weight="bold" style={{ color: colors.text }}>
                      {item.title}
                    </Text>
                    <Text size="xs" style={{ color: colors.textSecondary, marginTop: 1 }}>
                      {item.style} • {(item.prep_time || 0) + (item.cook_time || 0)}m {activeTab === 'liked' ? '• Saved' : ''}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

      </ScrollView>

      {/* Recipe Modal */}
      <RecipeModal
        recipe={selectedRecipe}
        isOpen={isBottomSheetOpen}
        onClose={handleCloseBottomSheet}
        isInCookbook={activeTab === 'recipes'}
        onRemix={handleOpenRemix}
      />

      {/* Remix Modal */}
      <RemixModal
        recipe={recipeToRemix}
        isOpen={isRemixModalOpen}
        onClose={() => setIsRemixModalOpen(false)}
        onRemix={handleRemix}
      />
    </SafeAreaView>
  );
}