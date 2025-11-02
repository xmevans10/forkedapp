import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { View, TouchableOpacity, RefreshControl, Animated } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, Avatar } from '@components/base';
import { RecipeGridItem } from '@components/recipe';
import { ProfileHeader, ProfileStats, ProfileBio, ProfileTabs, ProfileGrid } from '@components/profile';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores';
import { router } from 'expo-router';
import { useProfileData } from '@hooks';
import { useRecipeAnalytics } from '@utils/analytics';

export default function ProfileScreen() {
  const { colors } = useTheme();
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'recipes' | 'liked'>('recipes');
  const { trackProfileView, trackTabChange } = useRecipeAnalytics();

  // Use profile data hook
  const { stats, userCreatedRecipes, userSavedRecipes, isLoadingStats, isLoadingRecipes, counts, loadUserData } =
    useProfileData(user?.id);

  const [isBioExpanded, setIsBioExpanded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Animation refs for press states
  const recipesScale = useRef(new Animated.Value(1)).current;
  const followersScale = useRef(new Animated.Value(1)).current;
  const followingScale = useRef(new Animated.Value(1)).current;

  // Track profile view
  useEffect(() => {
    if (user?.id) {
      trackProfileView('self', user.id);
    }
  }, [user?.id, trackProfileView]);

  const handleRecipePress = useCallback((recipe: any) => {
    router.push(`/recipe/${recipe.id}`);
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadUserData();
    setRefreshing(false);
  };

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

  const renderRecipeItem = useCallback(
    ({ item: recipe }: { item: any; index: number }) => (
      <RecipeGridItem
        recipe={recipe}
        onPress={() => handleRecipePress(recipe)}
        showDeleteIndicator={activeTab === 'recipes'}
        showOverlay={false}
        size={120}
      />
    ),
    [activeTab, handleRecipePress]
  );

  const renderHeader = () => (
    <View>
      {/* Profile Header */}
      <ProfileHeader
        user={user}
        onSettingsPress={() => router.push('/settings')}
        onSetUsernamePress={() => router.push('/edit-profile')}
      />

      {/* Profile Info - Avatar and Stats */}
      <View style={{ paddingLeft: 8, paddingRight: 20 }}>
        {/* Avatar and Stats Row */}
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12, paddingLeft: 12 }}>
          {/* Profile Picture - 15% larger than lg (64px → 73.6px) */}
          <View style={{ transform: [{ scale: 1.15 }] }}>
            <Avatar
              size="lg"
              uri={user?.avatar_url || null}
              fallbackText={user?.display_name || user?.username || '?'}
              showShadow
              showBorder
            />
          </View>

          {/* Stats Section */}
          <View style={{ marginLeft: 12 }}>
            <ProfileStats
            isLoading={isLoadingStats}
            stats={stats}
            recipesCount={counts.total}
            onRecipesPress={() => router.push('/(tabs)/cookbook')}
            onFollowersPress={() => router.push(`/followers-following/${user?.id}?tab=followers`)}
            onFollowingPress={() => router.push(`/followers-following/${user?.id}?tab=following`)}
            recipesScale={recipesScale}
            followersScale={followersScale}
            followingScale={followingScale}
            onStatPressIn={handleStatPressIn}
            onStatPressOut={handleStatPressOut}
          />
          </View>
        </View>

        {/* Username Handle and Bio - Flexible container */}
        <View style={{ marginBottom: user?.bio ? 12 : 0 }}>
          <ProfileBio user={user} isBioExpanded={isBioExpanded} onBioToggle={() => setIsBioExpanded(!isBioExpanded)} />
        </View>
      </View>

      {/* Profile Tabs */}
      <ProfileTabs
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
          trackTabChange(tab === 'recipes' ? 'grid' : 'liked');
        }}
      />
    </View>
  );

  const currentRecipes = useMemo(() => {
    const recipes = activeTab === 'recipes' ? userCreatedRecipes : userSavedRecipes;
    return [...recipes].sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
  }, [activeTab, userCreatedRecipes, userSavedRecipes]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <FlashList
        data={currentRecipes}
        numColumns={3}
        estimatedItemSize={122}
        renderItem={renderRecipeItem}
        keyExtractor={(item, index) => `${activeTab}-${item.id || index}`}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={
          isLoadingRecipes ? (
            <View style={{ alignItems: 'center', paddingHorizontal: 20, paddingVertical: 40 }}>
              <Text size="lg" weight="semibold" style={{ color: colors.text, textAlign: 'center' }}>
                loading...
              </Text>
            </View>
          ) : counts.published === 0 && activeTab === 'recipes' ? (
            <View style={{ alignItems: 'center', paddingHorizontal: 20, paddingVertical: 40 }}>
              <Text size="lg" weight="semibold" style={{ color: colors.text, textAlign: 'center', marginTop: 16 }}>
                you haven't shared any recipes yet
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 8, marginBottom: 20 }}>
                create your first recipe to get started!
              </Text>
              <TouchableOpacity
                onPress={() => router.push('/(tabs)/create')}
                style={{
                  backgroundColor: colors.brandPrimaryDark,
                  paddingVertical: 12,
                  paddingHorizontal: 24,
                  borderRadius: 8,
                }}
              >
                <Text size="sm" weight="bold" style={{ color: colors.background }}>
                  create recipe
                </Text>
              </TouchableOpacity>
            </View>
          ) : null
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
        contentContainerStyle={{ paddingBottom: 8, paddingHorizontal: 4 }}
        ItemSeparatorComponent={null}
      />
    </SafeAreaView>
  );
}