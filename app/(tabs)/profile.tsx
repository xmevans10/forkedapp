import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { View, TouchableOpacity, RefreshControl, Animated } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, Avatar, Skeleton } from '@components/base';
import { RecipeGridItem } from '@components/recipe';
import { useTheme } from '@contexts';
import { useAuthStore, useRecipeStore } from '@stores';
import { getUserStats, getUserLikedRecipes, type UserStats } from '@services/user';
import { supabase } from '@services/supabase';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useRecipeCounts } from '@hooks';
import { useRecipeAnalytics } from '@utils/analytics';

export default function ProfileScreen() {
  const { colors } = useTheme();
  const { user } = useAuthStore();
  const { } = useRecipeStore();
  const [activeTab, setActiveTab] = useState<'recipes' | 'liked'>('recipes');
  const { trackProfileView, trackTabChange } = useRecipeAnalytics();
  
  // Supabase stats and recipes
  const [stats, setStats] = useState<UserStats | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const [userCreatedRecipes, setUserCreatedRecipes] = useState<any[]>([]);
  const [userSavedRecipes, setUserSavedRecipes] = useState<any[]>([]);
  const [isLoadingRecipes, setIsLoadingRecipes] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [isBioExpanded, setIsBioExpanded] = useState(false);

  // Animation refs for press states
  const recipesScale = useRef(new Animated.Value(1)).current;
  const followersScale = useRef(new Animated.Value(1)).current;
  const followingScale = useRef(new Animated.Value(1)).current;
  

  // Load user recipes, stats, and billing data
  const loadUserData = async () => {
    if (!user?.id) {
      setIsLoadingStats(false);
      setIsLoadingRecipes(false);
      return;
    }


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

      // Fetch user's liked recipes
      const { data: likedRecipesData, error: likedError } = await getUserLikedRecipes(user.id);
      if (likedError) {
        console.error('Error fetching liked recipes:', likedError);
      } else if (likedRecipesData) {
        setUserSavedRecipes(likedRecipesData.data);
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

  // Track profile view
  useEffect(() => {
    if (user?.id) {
      trackProfileView('self', user.id);
    }
  }, [user?.id, trackProfileView]);

  // Use unified counting logic
  const { counts, error: countsError } = useRecipeCounts(user?.id);

  // Memoized computed values for performance
  const likesCount = useMemo(() => stats?.totalLikes ?? userSavedRecipes.length, [stats?.totalLikes, userSavedRecipes.length]);
  const followingCount = useMemo(() => stats?.followingCount ?? 0, [stats?.followingCount]);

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


  const renderRecipeItem = useCallback(({ item: recipe }: { item: any; index: number }) => (
    <RecipeGridItem
      recipe={recipe}
      onPress={() => handleRecipePress(recipe)}
      showDeleteIndicator={activeTab === 'recipes'}
      showOverlay={false}
      size={120}
    />
  ), [activeTab, handleRecipePress]);

  const renderHeader = () => (
    <View>
      {/* Username prompt banner */}
      {(!user?.username || user?.username.startsWith('cook-')) && (
        <View style={{ backgroundColor: `${colors.accentPrimary}15`, borderColor: colors.accentPrimary, borderWidth: 1, margin: 16, borderRadius: 12, padding: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text size="sm" style={{ color: colors.text }}>
              Pick a username to personalize your profile.
            </Text>
            <TouchableOpacity
              onPress={() => router.push('/edit-profile')}
              style={{ paddingVertical: 8, paddingHorizontal: 12, backgroundColor: colors.accentPrimary, borderRadius: 8 }}
              accessibilityRole="button"
            >
              <Text size="sm" weight="bold" style={{ color: '#FFFFFF' }}>Set username</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
      {/* Header - Instagram Style */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16 }}>
        <View style={{ width: 44 }} />
        <Text 
          size="lg" 
          weight="semibold" 
          style={{ color: colors.text, textAlign: 'center' }}
          accessibilityRole="header"
        >
          {user?.display_name || user?.username || 'Profile'}
        </Text>
        <TouchableOpacity
          onPress={() => router.push('/settings')}
          style={{ padding: 12, minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' }}
        >
          <Ionicons name="settings-outline" size={24} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* User Info - Instagram-style Horizontal Layout */}
      <View style={{ paddingHorizontal: 20, paddingBottom: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 16 }}>
          {/* Profile Picture */}
          <View accessibilityLabel="Profile photo">
            <Avatar 
              size="lg" 
              showShadow 
              showBorder 
            />
          </View>
          
          {/* Stats Section */}
          <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-around', marginLeft: 20 }}>
            {isLoadingStats ? (
              <>
                <View style={{ alignItems: 'center' }}>
                  <View style={{ marginBottom: 2 }}>
                    <Skeleton width={24} height={16} />
                  </View>
                  <Text size="xs" style={{ color: colors.textSecondary }}>recipes</Text>
                </View>
                <View style={{ alignItems: 'center' }}>
                  <View style={{ marginBottom: 2 }}>
                    <Skeleton width={24} height={16} />
                  </View>
                  <Text size="xs" style={{ color: colors.textSecondary }}>followers</Text>
                </View>
                <View style={{ alignItems: 'center' }}>
                  <View style={{ marginBottom: 2 }}>
                    <Skeleton width={24} height={16} />
                  </View>
                  <Text size="xs" style={{ color: colors.textSecondary }}>following</Text>
                </View>
              </>
            ) : (
              <>
                <Animated.View style={{ transform: [{ scale: recipesScale }] }}>
                  <TouchableOpacity
                    style={{ alignItems: 'center', minHeight: 44, minWidth: 44, justifyContent: 'center' }}
                    onPress={() => router.push('/(tabs)/cookbook')}
                    onPressIn={() => handleStatPressIn(recipesScale)}
                    onPressOut={() => handleStatPressOut(recipesScale)}
                    accessibilityLabel={`${counts.total} recipes, button`}
                    accessibilityRole="button"
                  >
                    {countsError ? (
                      <Text size="lg" weight="bold" style={{ color: colors.error }}>--</Text>
                    ) : (
                      <Text size="lg" weight="bold" style={{ color: colors.text }}>{counts.total}</Text>
                    )}
                    <Text size="xs" weight="medium" style={{ color: colors.textSecondary, marginTop: 2, textTransform: 'uppercase' }}>recipes</Text>
                  </TouchableOpacity>
                </Animated.View>
                <Animated.View style={{ transform: [{ scale: followersScale }] }}>
                  <TouchableOpacity
                    style={{ alignItems: 'center', minHeight: 44, minWidth: 44, justifyContent: 'center' }}
                    onPress={() => router.push(`/followers-following/${user?.id}?tab=followers`)}
                    onPressIn={() => handleStatPressIn(followersScale)}
                    onPressOut={() => handleStatPressOut(followersScale)}
                    accessibilityLabel={`${stats?.followersCount ?? 0} followers, button`}
                    accessibilityRole="button"
                  >
                    <Text size="lg" weight="semibold" style={{ color: colors.text }}>{stats?.followersCount ?? 0}</Text>
                    <Text size="xs" weight="medium" style={{ color: colors.textSecondary, marginTop: 2, textTransform: 'uppercase' }}>followers</Text>
                  </TouchableOpacity>
                </Animated.View>
                <Animated.View style={{ transform: [{ scale: followingScale }] }}>
                  <TouchableOpacity
                    style={{ alignItems: 'center', minHeight: 44, minWidth: 44, justifyContent: 'center' }}
                    onPress={() => router.push(`/followers-following/${user?.id}?tab=following`)}
                    onPressIn={() => handleStatPressIn(followingScale)}
                    onPressOut={() => handleStatPressOut(followingScale)}
                    accessibilityLabel={`${followingCount} following, button`}
                    accessibilityRole="button"
                  >
                    <Text size="lg" weight="semibold" style={{ color: colors.text }}>{followingCount}</Text>
                    <Text size="xs" weight="medium" style={{ color: colors.textSecondary, marginTop: 2, textTransform: 'uppercase' }}>following</Text>
                  </TouchableOpacity>
                </Animated.View>
              </>
            )}
          </View>
        </View>

        {/* Username and Bio Section */}
        <View style={{ marginBottom: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <Text size="lg" weight="bold" style={{ color: colors.text }}>
              {user?.display_name || 'User'}
            </Text>
          </View>
          {user?.display_name && (
            <Text size="sm" style={{ color: colors.textSecondary, marginBottom: 4 }}>
              @{user?.username || 'username'}
            </Text>
          )}
          
          {/* Bio */}
          {user?.bio && (
            <TouchableOpacity
              onPress={() => setIsBioExpanded(!isBioExpanded)}
              style={{ marginBottom: 4 }}
            >
              <Text 
                size="sm" 
                style={{ color: colors.text }}
                numberOfLines={isBioExpanded ? undefined : 3}
              >
                {user.bio}
              </Text>
              {user.bio.length > 100 && (
                <Text size="xs" style={{ color: colors.accentPrimary, marginTop: 4 }}>
                  {isBioExpanded ? 'Show less' : 'More'}
                </Text>
              )}
            </TouchableOpacity>
          )}

        </View>
      </View>


      {/* Instagram-style Tabs */}
      <View style={{ flexDirection: 'row', paddingHorizontal: 20, marginBottom: 8, height: 44, alignItems: 'center' }}>
        <TouchableOpacity
          style={{
            flex: 1,
            height: 44,
            alignItems: 'center',
            justifyContent: 'center',
            borderBottomWidth: activeTab === 'recipes' ? 2 : 0,
            borderBottomColor: activeTab === 'recipes' ? colors.brandPrimaryDark : 'transparent',
          }}
          onPress={() => {
            setActiveTab('recipes');
            trackTabChange('grid');
          }}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'recipes' }}
          accessibilityLabel="My Recipes, tab 1 of 2"
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons 
              name="grid-outline" 
              size={20} 
              color={activeTab === 'recipes' ? colors.brandPrimaryDark : colors.textSecondary} 
            />
            <Text
              size="xs"
              weight="medium"
              style={{
                color: activeTab === 'recipes' ? colors.brandPrimaryDark : colors.textSecondary,
              }}
            >
              my recipes
            </Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          style={{
            flex: 1,
            height: 44,
            alignItems: 'center',
            justifyContent: 'center',
            borderBottomWidth: activeTab === 'liked' ? 2 : 0,
            borderBottomColor: activeTab === 'liked' ? colors.brandPrimaryDark : 'transparent',
          }}
          onPress={() => {
            setActiveTab('liked');
            trackTabChange('liked');
          }}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'liked' }}
          accessibilityLabel="Liked, tab 2 of 2"
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons 
              name="heart-outline" 
              size={20} 
              color={activeTab === 'liked' ? colors.brandPrimaryDark : colors.textSecondary} 
            />
            <Text
              size="xs"
              weight="medium"
              style={{
                color: activeTab === 'liked' ? colors.brandPrimaryDark : colors.textSecondary,
              }}
            >
              Liked
            </Text>
          </View>
        </TouchableOpacity>
      </View>

    </View>
  );

  const currentRecipes = useMemo(() => {
    const recipes = activeTab === 'recipes' ? userCreatedRecipes : userSavedRecipes;
    
    // Always sort by recent
    return [...recipes].sort((a, b) => 
      new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );
  }, [activeTab, userCreatedRecipes, userSavedRecipes]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <FlashList
        data={currentRecipes}
        numColumns={3}
        renderItem={renderRecipeItem}
        keyExtractor={(item, index) => `${activeTab}-${item.id || index}`}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={
          isLoadingRecipes ? (
            <View style={{ alignItems: 'center', paddingHorizontal: 20, paddingVertical: 40 }}>
              <Skeleton width={200} height={20} />
              <Skeleton width={150} height={16} />
            </View>
          ) : counts.published === 0 && activeTab === 'recipes' ? (
            <View style={{ alignItems: 'center', paddingHorizontal: 20, paddingVertical: 40 }}>
              <Ionicons name="restaurant-outline" size={64} color={colors.textSecondary} />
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
          ) : likesCount === 0 && activeTab === 'liked' ? (
            <View style={{ alignItems: 'center', paddingHorizontal: 20, paddingVertical: 40 }}>
              <Ionicons name="heart-outline" size={64} color={colors.textSecondary} />
              <Text size="lg" weight="semibold" style={{ color: colors.text, textAlign: 'center', marginTop: 16 }}>
                when you like a recipe, it appears here
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 8, marginBottom: 20 }}>
                save recipes to see them here!
              </Text>
              <TouchableOpacity
                onPress={() => router.push('/(tabs)/cookbook')}
                style={{
                  backgroundColor: colors.brandPrimaryDark,
                  paddingVertical: 12,
                  paddingHorizontal: 24,
                  borderRadius: 8,
                }}
              >
                <Text size="sm" weight="bold" style={{ color: colors.background }}>
                  discover recipes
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