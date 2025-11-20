
import { useState, useCallback, useRef } from 'react';
import { View, TouchableOpacity, RefreshControl, Animated, Share, Platform, ImageBackground, ActivityIndicator } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Text, Avatar, Skeleton, ErrorState } from '@components/base';
import { RecipeCard } from '@components/recipe';
import { ProfileSections, type ProfileSection } from './ProfileSections';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import type { User, UserStats } from '@types';

const BANNER_PATTERN_SOURCE = require('../../715f4d0d-32c4-44e6-9217-e389e79e4040.png');

interface CookingStats {
  totalCookedRecipes: number;
  currentStreak: number;
  lastCookedAt: number | null;
  hasHistory: boolean;
}

interface ProfileScreenProps {
  profileUser: User | null;
  stats: UserStats | null;
  sectionItems: any[];
  activeSection: ProfileSection;
  isLoading: boolean;
  error: string | null;
  refreshing: boolean;
  isBioExpanded: boolean;
  isViewingOwnProfile: boolean;
  isFollowing: boolean;
  isFollowLoading: boolean;
  showBackButton?: boolean;
  showShareButton?: boolean;
  showSettingsButton?: boolean;
  showUpgradeButton?: boolean;
  onUpgradePress?: () => void;
  recipesScale: Animated.Value;
  followersScale: Animated.Value;
  followingScale: Animated.Value;
  cookingStats?: CookingStats;
  onViewHistory?: () => void;
  onBioToggle: () => void;
  onRefresh: () => Promise<void>;
  onSectionChange: (section: ProfileSection) => void;
  onFollowToggle: () => Promise<void>;
  onSettingsPress?: () => void;
  onRecipePress: (recipe: any) => void;
  onFollowersPress: () => void;
  onFollowingPress: () => void;
  onStatPressIn: (scale: Animated.Value) => void;
  onStatPressOut: (scale: Animated.Value) => void;
}

export function ProfileScreen({
  profileUser,
  stats,
  sectionItems,
  activeSection,
  isLoading,
  error,
  refreshing,
  isBioExpanded,
  isViewingOwnProfile,
  isFollowing,
  isFollowLoading,
  showBackButton = false,
  showShareButton = true,
  showSettingsButton = false,
  showUpgradeButton = false,
  onUpgradePress,
  recipesScale,
  followersScale,
  followingScale,
  onViewHistory,
  onBioToggle,
  onRefresh,
  onSectionChange,
  onFollowToggle,
  onSettingsPress,
  onRecipePress,
  onFollowersPress,
  onFollowingPress,
  onStatPressIn,
  onStatPressOut,
}: ProfileScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [isShareLoading, setIsShareLoading] = useState(false);

  // Button animations
  const upgradeButtonScale = useRef(new Animated.Value(1)).current;
  const settingsButtonScale = useRef(new Animated.Value(1)).current;
  const shareButtonScale = useRef(new Animated.Value(1)).current;

  const handleUpgradePressIn = () => {
    Animated.spring(upgradeButtonScale, {
      toValue: 0.92,
      useNativeDriver: true,
      speed: 20,
      bounciness: 5,
    }).start();
  };

  const handleUpgradePressOut = () => {
    Animated.spring(upgradeButtonScale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 20,
      bounciness: 5,
    }).start();
  };

  const handleSettingsPressIn = () => {
    Animated.spring(settingsButtonScale, {
      toValue: 0.92,
      useNativeDriver: true,
      speed: 20,
      bounciness: 5,
    }).start();
  };

  const handleSettingsPressOut = () => {
    Animated.spring(settingsButtonScale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 20,
      bounciness: 5,
    }).start();
  };

  const handleSharePressIn = () => {
    Animated.spring(shareButtonScale, {
      toValue: 0.92,
      useNativeDriver: true,
      speed: 20,
      bounciness: 5,
    }).start();
  };

  const handleSharePressOut = () => {
    Animated.spring(shareButtonScale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 20,
      bounciness: 5,
    }).start();
  };

  const handleShareProfile = async () => {
    if (!profileUser?.username) return;
    try {
      setIsShareLoading(true);
      const shareText = `Check out ${profileUser?.display_name || profileUser?.username} 's recipes on Forked! They have ${stats?.recipes_count || 0} amazing recipes.`;
      const shareUrl = `https://forked.app/user/${profileUser.username}`;

      if (Platform.OS === 'ios') {
        // iOS: Use url parameter for native link sharing with preview
        await Share.share({
          url: shareUrl,
          message: shareText,
        });
      } else {
        // Android: Use message and title (Android doesn't support url parameter)
        await Share.share({
          message: `${shareText}\n\n${shareUrl}`,
          title: `Share ${profileUser?.display_name || profileUser?.username}'s Profile`,
        });
      }
    } catch (error) {
      console.error('Error sharing profile:', error);
    } finally {
      setIsShareLoading(false);
    }
  };

  const handleBannerPress = () => {
    router.push('/edit-profile');
  };

  const renderRecipeItem = useCallback(({ item: recipe }: { item: any }) => {
    // Use profileUser as fallback for author data since recipes on a profile are authored by that user
    const authorName = recipe.author_display_name || recipe.author_username || profileUser?.display_name || profileUser?.username || 'Unknown';
    const authorUsername = recipe.author_username || profileUser?.username || 'unknown';
    const authorAvatar = recipe.author_avatar_url || profileUser?.avatar_url;

    // Transform recipe data to match RecipeCard interface
    const transformedRecipe = {
      id: recipe.id,
      title: recipe.title,
      description: recipe.description,
      imageUrl: recipe.image_url,
      authorName,
      author: authorUsername,
      authorHandle: `@${authorUsername}`,
      authorAvatarUrl: authorAvatar,
      prepTime: recipe.prep_time,
      cookTime: recipe.cook_time,
      timeMinutes: recipe.timeMinutes,
      servings: recipe.servings,
      difficulty: recipe.difficulty,
      dietaryTags: recipe.dietary_tags || [],
    };

    return (
      <View style={{ paddingHorizontal: SPACING_SM, paddingVertical: SPACING_SM }}>
        <RecipeCard
          recipe={transformedRecipe}
          onPress={() => onRecipePress(recipe)}
          likeCount={recipe.likes_count}
        />
      </View>
    );
  }, [onRecipePress, profileUser]);

  if (isLoading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
        <View style={{ flex: 1 }}>
          {/* Header with back button */}
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16 }}>
            {showBackButton && (
              <TouchableOpacity onPress={() => router.back()} style={{ marginRight: 16 }}>
                <Ionicons name="arrow-back" size={24} color={colors.text} />
              </TouchableOpacity>
            )}
            <Skeleton width={120} height={24} className="mb-3" />
          </View>

          {/* Loading skeleton */}
          <View style={{ alignItems: 'center', paddingHorizontal: 20, paddingBottom: 20 }}>
            <Skeleton width={96} height={96} borderRadius={48} className="mb-3" />
            <Skeleton width={150} height={20} className="mb-2" />
            <Skeleton width={100} height={16} className="mb-4" />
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
            {showBackButton && (
              <TouchableOpacity onPress={() => router.back()} style={{ marginRight: 16 }}>
                <Ionicons name="arrow-back" size={24} color={colors.text} />
              </TouchableOpacity>
            )}
            <Text size="lg" weight="bold" style={{ color: colors.text }}>
              profile
            </Text>
          </View>

          <ErrorState
            title={error || 'user not found'}
            message="this user may not exist or may have been removed."
            retryLabel="go back"
            onRetry={() => showBackButton && router.back()}
          />
        </View>
      </SafeAreaView>
    );
  }

  const COVER_HEIGHT = 200;
  const AVATAR_SIZE = 96;
  const AVATAR_OVERLAP = AVATAR_SIZE / 2; // 50% overlap
  const SPACING = 16;
  const SPACING_SM = 12;

  const BannerContent = () => (
    <>
      {/* Cover Image */}
      {profileUser.cover_url ? (
        <Image
          source={{ uri: profileUser.cover_url }}
          style={{ width: '100%', height: '100%' }}
          contentFit="cover"
        />
      ) : (
        <ImageBackground
          source={BANNER_PATTERN_SOURCE}
          resizeMode={Platform.OS === 'android' ? 'cover' : 'repeat'}
          style={{ width: '100%', height: '100%' }}
          imageStyle={{ opacity: 0.33 }}
        >
          <View style={{
            width: '100%',
            height: '100%',
            backgroundColor: colors.background,
            opacity: 0.7,
          }} />
        </ImageBackground>
      )}

      {/* "Set Banner" CTA overlay when viewing own profile without banner */}
      {isViewingOwnProfile && !profileUser.cover_url && (
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 15,
          }}
        >
          <View style={{ alignItems: 'center', gap: 8 }}>
            <Ionicons name="image-outline" size={40} color={colors.text} />
            <Text size="lg" weight="semibold" style={{ color: colors.text }}>
              Set Banner
            </Text>
          </View>
        </View>
      )}
    </>
  );

  const renderHeader = () => (
    <View style={{ backgroundColor: colors.background }}>
      {/* Banner container - fixed height, banner will scroll with content */}
      <View style={{
        height: COVER_HEIGHT,
        backgroundColor: colors.border,
        overflow: 'visible',
        zIndex: 1,
        marginBottom: AVATAR_OVERLAP / 2, // Space for avatar overlap
      }}>
        {isViewingOwnProfile ? (
          <TouchableOpacity
            onPress={handleBannerPress}
            activeOpacity={0.8}
            style={{ width: '100%', height: '100%' }}
          >
            <BannerContent />
          </TouchableOpacity>
        ) : (
          <BannerContent />
        )}

        {/* Back Button - standardized with RecipeHeader */}
        {showBackButton && (
          <TouchableOpacity
            style={{
              position: 'absolute',
              top: insets.top + 12,
              left: 12,
              width: 32,
              height: 32,
              borderRadius: 16,
              backgroundColor: colors.background,
              alignItems: 'center',
              justifyContent: 'center',
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: 0.05,
              shadowRadius: 2,
              elevation: 2,
              zIndex: 20,
            }}
            onPress={() => router.back()}
            activeOpacity={0.8}
            accessible
            accessibilityRole="button"
            accessibilityLabel="go back"
          >
            <Ionicons name="arrow-back" size={20} color={colors.text} />
          </TouchableOpacity>
        )}

        {/* Avatar absolutely positioned to overlap banner */}
        <View style={{
          position: 'absolute',
          bottom: -AVATAR_OVERLAP / 2,
          left: SPACING,
          zIndex: 10,
        }}>
          <Avatar
            size="xl"
            uri={profileUser.avatar_url}
            fallbackText={profileUser.display_name || profileUser.username}
            showShadow
            showBorder
            customSize={AVATAR_SIZE}
          />
        </View>
      </View>

      {/* Spacer for avatar - matches bottom overlap amount */}
      <View style={{ height: AVATAR_OVERLAP / 2 }} />

      {/* User Info Section */}
      <View style={{ paddingHorizontal: SPACING, backgroundColor: colors.background, marginBottom: SPACING }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
          <Text size="xl" weight="bold" style={{ color: colors.text, flex: 1, marginRight: 12 }} numberOfLines={1}>
            {profileUser.display_name || profileUser.username}
          </Text>

          {/* Settings, Share, and Follow Icons */}
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            {/* Follow Button (if not own profile) - inline with icons */}
            {!isViewingOwnProfile && (
              <TouchableOpacity
                onPress={onFollowToggle}
                disabled={isFollowLoading}
                style={{
                  paddingVertical: 6,
                  paddingHorizontal: 16,
                  justifyContent: 'center',
                  alignItems: 'center',
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: isFollowing ? colors.brandPrimaryDark : colors.brandPrimaryDark,
                  backgroundColor: isFollowing ? 'transparent' : `${colors.brandPrimaryDark}D9`,
                  opacity: isFollowLoading ? 0.6 : 1,
                  minWidth: 120,
                }}
                accessible
                accessibilityRole="button"
                accessibilityLabel={isFollowing ? 'following' : 'follow'}
              >
                {isFollowLoading ? (
                  <ActivityIndicator size="small" color={isFollowing ? colors.brandPrimaryDark : colors.background} />
                ) : (
                  <Text
                    size="xs"
                    weight="semibold"
                    style={{ color: isFollowing ? colors.brandPrimaryDark : colors.background }}
                  >
                    {isFollowing ? 'following' : 'follow'}
                  </Text>
                )}
              </TouchableOpacity>
            )}

            {showUpgradeButton && !!onUpgradePress && (
              <TouchableOpacity
                onPress={onUpgradePress}
                onPressIn={handleUpgradePressIn}
                onPressOut={handleUpgradePressOut}
                style={{
                  paddingVertical: 4,
                  paddingHorizontal: 8,
                  justifyContent: 'center',
                  alignItems: 'center',
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: colors.accentPrimary,
                }}
                accessible
                accessibilityRole="button"
                accessibilityLabel="upgrade to pro"
              >
                <Animated.View style={{ transform: [{ scale: upgradeButtonScale }] }}>
                  <Text size="xs" weight="bold" style={{ color: colors.accentPrimary }}>
                    upgrade
                  </Text>
                </Animated.View>
              </TouchableOpacity>
            )}

            {showSettingsButton && isViewingOwnProfile && (
              <Animated.View style={{ transform: [{ scale: settingsButtonScale }] }}>
                <TouchableOpacity
                  onPress={onSettingsPress}
                  onPressIn={handleSettingsPressIn}
                  onPressOut={handleSettingsPressOut}
                  style={{
                    minHeight: 44,
                    minWidth: 44,
                    justifyContent: 'center',
                    alignItems: 'center',
                    borderRadius: 22,
                  }}
                  accessible
                  accessibilityRole="button"
                  accessibilityLabel="settings"
                >
                  <Ionicons name="settings-outline" size={20} color={colors.text} />
                </TouchableOpacity>
              </Animated.View>
            )}

            {showShareButton && (
              <Animated.View style={{ transform: [{ scale: shareButtonScale }] }}>
                <TouchableOpacity
                  onPress={handleShareProfile}
                  onPressIn={handleSharePressIn}
                  onPressOut={handleSharePressOut}
                  disabled={isShareLoading}
                  style={{
                    minHeight: 44,
                    minWidth: 44,
                    justifyContent: 'center',
                    alignItems: 'center',
                    borderRadius: 22,
                    opacity: isShareLoading ? 0.6 : 1,
                  }}
                  accessible
                  accessibilityRole="button"
                  accessibilityLabel="share profile"
                >
                  <Ionicons name="share-outline" size={20} color={colors.text} />
                </TouchableOpacity>
              </Animated.View>
            )}
          </View>
        </View>

        <Text size="sm" style={{ color: colors.textSecondary }}>
          @{profileUser.username}
        </Text>
      </View>

      {/* Bio Section */}
      {profileUser.bio && (
        <TouchableOpacity
          onPress={onBioToggle}
          style={{ paddingHorizontal: SPACING, marginBottom: SPACING, backgroundColor: colors.background }}
        >
          <Text
            size="sm"
            style={{ color: colors.text, lineHeight: 20 }}
            numberOfLines={isBioExpanded ? undefined : 3}
          >
            {profileUser.bio}
          </Text>
          {profileUser.bio.length > 100 && (
            <Text size="xs" style={{ color: colors.accentPrimary, marginTop: SPACING_SM }}>
              {isBioExpanded ? 'show less' : 'more'}
            </Text>
          )}
        </TouchableOpacity>
      )}

      {/* Stats Row */}
      <View style={{
        paddingHorizontal: SPACING,
        flexDirection: 'row',
        gap: 20,
        marginBottom: SPACING - 4,
        paddingBottom: SPACING,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        backgroundColor: colors.background,
      }}>
        <Animated.View style={{ transform: [{ scale: recipesScale }] }}>
          <TouchableOpacity
            style={{ alignItems: 'center', minHeight: 44, minWidth: 44, justifyContent: 'center' }}
            onPress={() => { }}
            onPressIn={() => onStatPressIn(recipesScale)}
            onPressOut={() => onStatPressOut(recipesScale)}
            accessible
            accessibilityRole="button"
            accessibilityLabel={`${stats?.recipes_count ?? 0} recipes`}
          >
            <Text size="lg" weight="bold" style={{ color: colors.text }}>
              {stats?.recipes_count ?? 0}
            </Text>
            <Text size="xs" style={{ color: colors.textSecondary, marginTop: 2 }}>
              recipes
            </Text>
          </TouchableOpacity>
        </Animated.View>

        <Animated.View style={{ transform: [{ scale: followersScale }] }}>
          <TouchableOpacity
            style={{ alignItems: 'center', minHeight: 44, minWidth: 44, justifyContent: 'center' }}
            onPress={onFollowersPress}
            onPressIn={() => onStatPressIn(followersScale)}
            onPressOut={() => onStatPressOut(followersScale)}
            accessible
            accessibilityRole="button"
            accessibilityLabel={`${stats?.followers_count ?? 0} followers`}
          >
            <Text size="lg" weight="bold" style={{ color: colors.text }}>
              {stats?.followers_count ?? 0}
            </Text>
            <Text size="xs" style={{ color: colors.textSecondary, marginTop: 2 }}>
              followers
            </Text>
          </TouchableOpacity>
        </Animated.View>

        <Animated.View style={{ transform: [{ scale: followingScale }] }}>
          <TouchableOpacity
            style={{ alignItems: 'center', minHeight: 44, minWidth: 44, justifyContent: 'center' }}
            onPress={onFollowingPress}
            onPressIn={() => onStatPressIn(followingScale)}
            onPressOut={() => onStatPressOut(followingScale)}
            accessible
            accessibilityRole="button"
            accessibilityLabel={`${stats?.following_count ?? 0} following`}
          >
            <Text size="lg" weight="bold" style={{ color: colors.text }}>
              {stats?.following_count ?? 0}
            </Text>
            <Text size="xs" style={{ color: colors.textSecondary, marginTop: 2 }}>
              following
            </Text>
          </TouchableOpacity>
        </Animated.View>

        {/* Cooking History Button - show if user has cooking history */}
        {/* Cooking History Button - always show */}
        {onViewHistory && (
          <View style={{ justifyContent: 'center' }}>
            <TouchableOpacity
              onPress={onViewHistory}
              style={{
                paddingVertical: 6,
                paddingHorizontal: 16,
                justifyContent: 'center',
                alignItems: 'center',
                borderRadius: 16,
                borderWidth: 1,
                borderColor: colors.brandPrimaryDark,
                backgroundColor: 'transparent',
                minWidth: 120,
              }}
              accessible
              accessibilityRole="button"
              accessibilityLabel="view cooking history"
            >
              <Text
                size="xs"
                weight="semibold"
                style={{ color: colors.brandPrimaryDark }}
              >
                cooking history
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Section Tabs */}
      <ProfileSections activeSection={activeSection} onSectionChange={onSectionChange} />
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['bottom']}>
      <FlashList
        data={sectionItems}
        renderItem={renderRecipeItem}
        keyExtractor={(item, index) => `recipe-${item.id || index}`}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={
          <View style={{
            paddingHorizontal: SPACING,
            paddingVertical: 48,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <Ionicons name="restaurant-outline" size={56} color={colors.textSecondary} style={{ opacity: 0.5, marginBottom: SPACING }} />
            <Text size="lg" weight="semibold" style={{ color: colors.text, textAlign: 'center' }}>
              {activeSection === 'recipes' ? 'no recipes yet' : `no ${activeSection} yet`}
            </Text>
            <Text size="sm" style={{ color: colors.textSecondary, textAlign: 'center', marginTop: SPACING_SM, lineHeight: 20 }}>
              {isViewingOwnProfile
                ? activeSection === 'recipes'
                  ? 'create your first recipe to get started!'
                  : activeSection === 'forks'
                    ? 'you haven\'t forked anything yet'
                    : `you haven't ${activeSection} anything yet`
                : `${profileUser?.display_name || profileUser?.username} hasn't shared anything in this section yet.`
              }
            </Text>
          </View>
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.brandPrimaryDark}
            colors={[colors.brandPrimaryDark]}
          />
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 32 }}
        scrollEventThrottle={16}
      />
    </SafeAreaView>
  );
}
