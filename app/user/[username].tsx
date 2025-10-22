import { useState, useEffect } from 'react';
import { View, ScrollView, TouchableOpacity, RefreshControl, FlatList, Alert, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { Text, Avatar, Button, Skeleton, EmptyState, ErrorState } from '@components/base';
import { RecipeModal, RemixModal } from '@components/recipe';
import { useTheme } from '@contexts';
import { useAuthStore, useSocialStore, useRecipeStore } from '@stores';
import { getUserByUsername, getUserStats, getUserRecipes, type UserStats } from '@services/user';
import { likeRecipe, unlikeRecipe, saveRecipe, unsaveRecipe } from '@services/recipes';
import { Ionicons } from '@expo/vector-icons';
import type { User } from '@types';

export default function UserProfileScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const { colors } = useTheme();
  const { user: currentUser } = useAuthStore();
  const { isFollowingUser, follow, unfollow, isLoadingFollow } = useSocialStore();
  const { saveRecipeToCookbook, removeRecipeFromCookbook, isRecipeInCookbook, toggleLikeRecipe, isRecipeLiked } = useRecipeStore();

  const [profileUser, setProfileUser] = useState<User | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [recipes, setRecipes] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  
  // Recipe modal state
  const [selectedRecipe, setSelectedRecipe] = useState<any>(null);
  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false);
  const [isRemixModalOpen, setIsRemixModalOpen] = useState(false);
  const [recipeToRemix, setRecipeToRemix] = useState<any>(null);

  const isOwnProfile = currentUser?.username === username;
  const isFollowing = profileUser?.id ? isFollowingUser(profileUser.id) : false;
  const isFollowLoading = profileUser?.id ? isLoadingFollow[profileUser.id] || false : false;

  useEffect(() => {
    // Redirect to own profile tab if viewing own username
    if (isOwnProfile) {
      router.replace('/(tabs)/profile');
      return;
    }

    fetchUserData();
  }, [username]);

  const fetchUserData = async () => {
    if (!username) {
      setError('Invalid username');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Get user by username
      const { data: user, error: userError } = await getUserByUsername(username);

      if (userError || !user) {
        setError('User not found');
        setIsLoading(false);
        return;
      }

      setProfileUser(user);

      // Get user stats
      const { data: userStats } = await getUserStats(user.id);
      if (userStats) {
        setStats(userStats);
      }

      // Get user recipes
      const { data: recipesData } = await getUserRecipes(user.id, 20, 0);
      if (recipesData && recipesData.data) {
        setRecipes(recipesData.data);
      }

      setIsLoading(false);
    } catch (err) {
      setError('Failed to load profile');
      setIsLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchUserData();
    setRefreshing(false);
  };

  const handleFollowToggle = async () => {
    if (!profileUser) return;

    try {
      if (isFollowing) {
        await unfollow(profileUser.id);
      } else {
        await follow(profileUser.id);
      }

      // Refetch stats to get updated follower count
      const { data: userStats } = await getUserStats(profileUser.id);
      if (userStats) {
        setStats(userStats);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to update follow status');
    }
  };

  const handleRecipePress = (recipe: any) => {
    // Map database recipe to expected format
    const mappedRecipe = {
      id: recipe.id,
      title: recipe.title,
      description: recipe.description,
      imageUrl: recipe.image_url,
      authorName: profileUser?.display_name || profileUser?.username || 'User',
      author: profileUser?.username || 'user',
      authorAvatarUrl: profileUser?.avatar_url,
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

  if (isLoading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <View style={{ flex: 1 }}>
          {/* Header with back button */}
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16 }}>
            <TouchableOpacity onPress={() => router.back()} style={{ marginRight: 16 }}>
              <Ionicons name="arrow-back" size={24} color={colors.text} />
            </TouchableOpacity>
            <Skeleton width={120} height={24} />
          </View>

          {/* Loading skeleton */}
          <View style={{ alignItems: 'center', paddingHorizontal: 20, paddingBottom: 20 }}>
            <Skeleton width={96} height={96} style={{ borderRadius: 48, marginBottom: 12 }} />
            <Skeleton width={150} height={20} style={{ marginBottom: 8 }} />
            <Skeleton width={100} height={16} style={{ marginBottom: 16 }} />
            <View style={{ flexDirection: 'row', gap: 24 }}>
              <Skeleton width={60} height={40} />
              <Skeleton width={60} height={40} />
              <Skeleton width={60} height={40} />
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !profileUser) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <View style={{ flex: 1 }}>
          {/* Header with back button */}
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16 }}>
            <TouchableOpacity onPress={() => router.back()} style={{ marginRight: 16 }}>
              <Ionicons name="arrow-back" size={24} color={colors.text} />
            </TouchableOpacity>
            <Text size="lg" weight="bold" style={{ color: colors.text }}>
              Profile
            </Text>
          </View>

          <ErrorState
            title={error || 'User not found'}
            description="This user may not exist or may have been removed."
            actionLabel="Go Back"
            onAction={() => router.back()}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.accentPrimary} />
        }
      >
        {/* Header with back button */}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16 }}>
          <TouchableOpacity onPress={() => router.back()} style={{ marginRight: 16 }}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text size="lg" weight="bold" style={{ color: colors.text }}>
            @{profileUser.username}
          </Text>
        </View>

        {/* User Info - Centered Layout */}
        <View style={{ alignItems: 'center', paddingHorizontal: 20, paddingBottom: 20 }}>
          <Avatar
            size="xl"
            uri={profileUser.avatar_url}
            fallbackText={profileUser.display_name || profileUser.username}
          />
          <Text size="lg" weight="bold" style={{ color: colors.text, marginTop: 12, textAlign: 'center' }}>
            {profileUser.display_name || profileUser.username}
          </Text>
          <Text size="sm" style={{ color: colors.textSecondary, marginBottom: 16 }}>
            @{profileUser.username}
          </Text>

          {/* Bio */}
          {profileUser.bio && (
            <Text size="sm" style={{ color: colors.text, textAlign: 'center', marginBottom: 16 }}>
              {profileUser.bio}
            </Text>
          )}

          {/* Stats */}
          <View style={{ flexDirection: 'row', gap: 24, marginBottom: 16 }}>
            <View style={{ alignItems: 'center' }}>
              <Text size="sm" weight="bold" style={{ color: colors.text }}>
                {stats?.recipeCount ?? 0}
              </Text>
              <Text size="xs" style={{ color: colors.textSecondary }}>Recipes</Text>
            </View>
            <TouchableOpacity
              style={{ alignItems: 'center' }}
              onPress={() => router.push(`/followers-following/${profileUser.id}?tab=followers`)}
            >
              <Text size="sm" weight="bold" style={{ color: colors.text }}>
                {stats?.followersCount ?? 0}
              </Text>
              <Text size="xs" style={{ color: colors.textSecondary }}>Followers</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{ alignItems: 'center' }}
              onPress={() => router.push(`/followers-following/${profileUser.id}?tab=following`)}
            >
              <Text size="sm" weight="bold" style={{ color: colors.text }}>
                {stats?.followingCount ?? 0}
              </Text>
              <Text size="xs" style={{ color: colors.textSecondary }}>Following</Text>
            </TouchableOpacity>
          </View>

          {/* Follow/Unfollow Button */}
          <Button
            onPress={handleFollowToggle}
            variant={isFollowing ? 'ghost' : 'primary'}
            size="md"
            loading={isFollowLoading}
            disabled={isFollowLoading}
            style={{ width: '100%', maxWidth: 200 }}
          >
            {isFollowing ? 'Following' : 'Follow'}
          </Button>
        </View>

        {/* Recipes Tab */}
        <View style={{ paddingHorizontal: 20 }}>
          <Text size="sm" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
            Recipes ({stats?.recipeCount ?? 0})
          </Text>

          {recipes.length === 0 ? (
            <EmptyState
              icon="restaurant-outline"
              title="No recipes yet"
              description={`${profileUser.display_name || profileUser.username} hasn't created any recipes yet.`}
            />
          ) : (
            <View>
              {recipes.map((recipe, index) => (
                <TouchableOpacity
                  key={`recipe-${recipe.id || index}`}
                  style={{ marginBottom: 12 }}
                  onPress={() => handleRecipePress(recipe)}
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
                      <Ionicons name="restaurant" size={18} color={colors.textSecondary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text size="xs" weight="bold" style={{ color: colors.text }}>
                        {recipe.title || 'Untitled Recipe'}
                      </Text>
                      <Text size="xs" style={{ color: colors.textSecondary, marginTop: 1 }}>
                        {recipe.style || 'No style'} • {(recipe.prep_time || 0) + (recipe.cook_time || 0)}m
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Recipe Modal */}
      <RecipeModal
        recipe={selectedRecipe}
        isOpen={isBottomSheetOpen}
        onClose={handleCloseBottomSheet}
        isInCookbook={false}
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

