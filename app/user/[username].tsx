import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { View, ScrollView, TouchableOpacity, RefreshControl, Alert, Share, Animated, Platform } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { Text, Avatar, Button, Skeleton, EmptyState, ErrorState } from '@components/base';
import { RecipeGridItem } from '@components/recipe';
import { useTheme } from '@contexts';
import { useAuthStore, useSocialStore, useRecipeStore } from '@stores';
import { getUserByUsername, getUserStats, getUserRecipes, type UserStats } from '@services/user';
import { likeRecipe, unlikeRecipe, saveRecipe, unsaveRecipe } from '@services/recipes';
import { Ionicons } from '@expo/vector-icons';
import type { User } from '@types';
import * as Sharing from 'expo-sharing';

export default function UserProfileScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const { user: currentUser } = useAuthStore();
  const { colors } = useTheme();
  const { isFollowingUser, follow, unfollow, isLoadingFollow } = useSocialStore();
  const { saveRecipeToCookbook, removeRecipeFromCookbook, isRecipeInCookbook, toggleLikeRecipe, isRecipeLiked } = useRecipeStore();

  const [profileUser, setProfileUser] = useState<User | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [recipes, setRecipes] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [isBioExpanded, setIsBioExpanded] = useState(false);
  const [sortBy, setSortBy] = useState<'recent' | 'liked' | 'alphabetical'>('recent');

  // Animation refs for press states
  const recipesScale = useRef(new Animated.Value(1)).current;
  const followersScale = useRef(new Animated.Value(1)).current;
  const followingScale = useRef(new Animated.Value(1)).current;
  

  const isFollowing = profileUser?.id ? isFollowingUser(profileUser.id) : false;
  const isFollowLoading = profileUser?.id ? isLoadingFollow[profileUser.id] || false : false;

  // Handle redirect to own profile - must be after all hooks
  useEffect(() => {
    if (currentUser?.username === username) {
      router.replace('/(tabs)/profile');
    }
  }, [currentUser?.username, username]);

  const fetchUserData = useCallback(async () => {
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
  }, [username]);

  useEffect(() => {
    if (username) {
      fetchUserData();
    }
  }, [username, fetchUserData]);

  // Early return after all hooks - safe to do now
  if (currentUser?.username === username) {
    return null;
  }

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

  const handleRecipePress = useCallback((recipe: any) => {
    router.push(`/recipe/${recipe.id}`);
  }, []);

  // Animation handlers for stats
  const handleStatPressIn = (scaleAnim: Animated.Value) => {
    Animated.spring(scaleAnim, {
      toValue: 0.95,
      useNativeDriver: true,
      tension: 300,
      friction: 10,
    }).start();
  };

  const handleStatPressOut = (scaleAnim: Animated.Value) => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      tension: 300,
      friction: 10,
    }).start();
  };

  const handleShareProfile = async () => {
    try {
      const shareText = `Check out ${profileUser?.display_name || profileUser?.username}'s recipes on Forked! They have ${stats?.recipeCount || 0} amazing recipes.`;
      const shareUrl = `https://forked.app/user/${profileUser?.username}`;
      
      if (Platform.OS === 'ios') {
        await Sharing.shareAsync(shareUrl, {
          mimeType: 'text/plain',
          dialogTitle: 'Share Profile',
        });
      } else {
        Alert.alert('Share Profile', `${shareText}\n\n${shareUrl}`);
      }
    } catch (error) {
      console.error('Error sharing profile:', error);
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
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
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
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

  const renderRecipeItem = useCallback(({ item: recipe, index }: { item: any; index: number }) => (
    <RecipeGridItem
      recipe={recipe}
      onPress={() => handleRecipePress(recipe)}
      showOverlay={true}
      size={120}
    />
  ), [handleRecipePress]);

  // Memoized sorted recipes
  const sortedRecipes = useMemo(() => {
    return [...recipes].sort((a, b) => {
      switch (sortBy) {
        case 'recent':
          return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
        case 'liked':
          return (b.likes_count || 0) - (a.likes_count || 0);
        case 'alphabetical':
          return a.title.localeCompare(b.title);
        default:
          return 0;
      }
    });
  }, [recipes, sortBy]);

  const renderHeader = () => (
    <View>
      {/* Header with back button and share */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16 }}>
        <TouchableOpacity 
          onPress={() => router.back()} 
          style={{ marginRight: 16, minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' }}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={handleShareProfile}
          style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' }}
        >
          <Ionicons name="share-outline" size={24} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* User Info - Instagram-style Horizontal Layout */}
      <View style={{ paddingHorizontal: 20, paddingBottom: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 16 }}>
          {/* Profile Picture */}
          <Avatar
            size="xl"
            uri={profileUser.avatar_url}
            fallbackText={profileUser.display_name || profileUser.username}
            showShadow
            showBorder
          />
          
          {/* Stats Section */}
          <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-around', marginLeft: 20 }}>
            <Animated.View style={{ transform: [{ scale: recipesScale }] }}>
              <TouchableOpacity
                style={{ alignItems: 'center', minHeight: 44, minWidth: 44, justifyContent: 'center' }}
                onPress={() => {}}
                onPressIn={() => handleStatPressIn(recipesScale)}
                onPressOut={() => handleStatPressOut(recipesScale)}
              >
                <Text size="xl" weight="bold" style={{ color: colors.text }}>
                  {stats?.recipeCount ?? 0}
                </Text>
                <Text size="xs" weight="medium" style={{ color: colors.textSecondary, marginTop: 2 }}>Recipes</Text>
              </TouchableOpacity>
            </Animated.View>
            <Animated.View style={{ transform: [{ scale: followersScale }] }}>
              <TouchableOpacity
                style={{ alignItems: 'center', minHeight: 44, minWidth: 44, justifyContent: 'center' }}
                onPress={() => router.push(`/followers-following/${profileUser.id}?tab=followers`)}
                onPressIn={() => handleStatPressIn(followersScale)}
                onPressOut={() => handleStatPressOut(followersScale)}
              >
                <Text size="lg" weight="semibold" style={{ color: colors.text }}>
                  {stats?.followersCount ?? 0}
                </Text>
                <Text size="xs" weight="medium" style={{ color: colors.textSecondary, marginTop: 2 }}>Followers</Text>
              </TouchableOpacity>
            </Animated.View>
            <Animated.View style={{ transform: [{ scale: followingScale }] }}>
              <TouchableOpacity
                style={{ alignItems: 'center', minHeight: 44, minWidth: 44, justifyContent: 'center' }}
                onPress={() => router.push(`/followers-following/${profileUser.id}?tab=following`)}
                onPressIn={() => handleStatPressIn(followingScale)}
                onPressOut={() => handleStatPressOut(followingScale)}
              >
                <Text size="lg" weight="semibold" style={{ color: colors.text }}>
                  {stats?.followingCount ?? 0}
                </Text>
                <Text size="xs" weight="medium" style={{ color: colors.textSecondary, marginTop: 2 }}>Following</Text>
              </TouchableOpacity>
            </Animated.View>
          </View>
        </View>

        {/* Username and Bio Section */}
        <View style={{ marginBottom: 8 }}>
          <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 4 }}>
            {profileUser.display_name || profileUser.username}
          </Text>
          <Text size="sm" style={{ color: colors.textSecondary, marginBottom: 4 }}>
            @{profileUser.username}
          </Text>

          {/* Bio */}
          {profileUser.bio && (
            <TouchableOpacity
              onPress={() => setIsBioExpanded(!isBioExpanded)}
              style={{ marginBottom: 4 }}
            >
              <Text 
                size="sm" 
                style={{ color: colors.text }}
                numberOfLines={isBioExpanded ? undefined : 3}
              >
                {profileUser.bio}
              </Text>
              {profileUser.bio.length > 100 && (
                <Text size="xs" style={{ color: colors.accentPrimary, marginTop: 4 }}>
                  {isBioExpanded ? 'Show less' : 'Read more'}
                </Text>
              )}
            </TouchableOpacity>
          )}

          {/* Follow/Unfollow Button */}
          <Button
            onPress={handleFollowToggle}
            variant={isFollowing ? 'ghost' : 'primary'}
            size="md"
            loading={isFollowLoading}
            disabled={isFollowLoading}
            style={{ width: '100%', maxWidth: 200, marginTop: 4 }}
          >
            {isFollowing ? 'Following' : 'Follow'}
          </Button>
        </View>
      </View>

      {/* Recipes Section with Sort Options */}
      <View style={{ paddingHorizontal: 20, marginBottom: 8 }}>
        <Text size="sm" weight="bold" style={{ color: colors.text, marginBottom: 8 }}>
          Recipes ({stats?.recipeCount ?? 0})
        </Text>
        
        {/* Sort Options */}
        {sortedRecipes.length > 0 && (
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
            <TouchableOpacity
              style={{
                paddingVertical: 6,
                paddingHorizontal: 12,
                backgroundColor: sortBy === 'recent' ? colors.brandPrimaryDark : colors.backgroundSecondary,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: colors.border,
              }}
              onPress={() => setSortBy('recent')}
            >
              <Text
                size="xs"
                weight="medium"
                style={{
                  color: sortBy === 'recent' ? colors.background : colors.text,
                }}
              >
                Recent
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{
                paddingVertical: 6,
                paddingHorizontal: 12,
                backgroundColor: sortBy === 'liked' ? colors.brandPrimaryDark : colors.backgroundSecondary,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: colors.border,
              }}
              onPress={() => setSortBy('liked')}
            >
              <Text
                size="xs"
                weight="medium"
                style={{
                  color: sortBy === 'liked' ? colors.background : colors.text,
                }}
              >
                Most Liked
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{
                paddingVertical: 6,
                paddingHorizontal: 12,
                backgroundColor: sortBy === 'alphabetical' ? colors.brandPrimaryDark : colors.backgroundSecondary,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: colors.border,
              }}
              onPress={() => setSortBy('alphabetical')}
            >
              <Text
                size="xs"
                weight="medium"
                style={{
                  color: sortBy === 'alphabetical' ? colors.background : colors.text,
                }}
              >
                A-Z
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <FlashList
        data={sortedRecipes}
        numColumns={3}
        renderItem={renderRecipeItem}
        keyExtractor={(item, index) => `recipe-${item.id || index}`}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={
          <View style={{ paddingHorizontal: 20, paddingVertical: 40 }}>
            <Ionicons name="restaurant-outline" size={64} color={colors.textSecondary} />
            <Text size="lg" weight="semibold" style={{ color: colors.text, textAlign: 'center', marginTop: 16 }}>
              No recipes yet
            </Text>
            <Text size="sm" style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 8 }}>
              {profileUser.display_name || profileUser.username} hasn't created any recipes yet.
            </Text>
          </View>
        }
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={handleRefresh} 
            tintColor={colors.brandPrimaryDark}
            colors={[colors.brandPrimaryDark]}
          />
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 32, paddingHorizontal: 8 }}
        ItemSeparatorComponent={() => <View style={{ height: 4 }} />}
      />

    </SafeAreaView>
  );
}

