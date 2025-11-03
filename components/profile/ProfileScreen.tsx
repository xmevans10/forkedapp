import { useState, useCallback, useEffect, useRef } from 'react';
import { View, TouchableOpacity, RefreshControl, Alert, Animated, Platform, Easing } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Text, Avatar, Button, Skeleton, ErrorState } from '@components/base';
import { RecipeCard } from '@components/recipe';
import { ProfileSections, type ProfileSection } from './ProfileSections';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import type { User, UserStats } from '@types';
import * as Sharing from 'expo-sharing';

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
  const [upgradeWidth, setUpgradeWidth] = useState(0);
  const shineAnim = useRef(new Animated.Value(0)).current;
  const shineLoopRef = useRef<Animated.CompositeAnimation | null>(null);

  // Ensure animation always runs and restarts when visibility changes
  useEffect(() => {
    if (shineLoopRef.current) {
      shineLoopRef.current.stop();
      shineLoopRef.current = null;
    }

    // 33% faster sweep (1200ms) and ~16% less frequent overall (add ~700ms pause)
    const SWEEP_DURATION_MS = 1200;
    const PAUSE_MS = 700;

    shineAnim.setValue(0);
    shineLoopRef.current = Animated.loop(
      Animated.sequence([
        Animated.timing(shineAnim, {
          toValue: 1,
          duration: SWEEP_DURATION_MS,
          easing: Easing.linear,
          useNativeDriver: true,
          isInteraction: false,
        }),
        Animated.delay(PAUSE_MS),
      ]),
      { resetBeforeIteration: true }
    );
    shineLoopRef.current.start();

    return () => {
      if (shineLoopRef.current) shineLoopRef.current.stop();
    };
  }, []);

  const handleShareProfile = async () => {
    if (!profileUser) return;
    try {
      setIsShareLoading(true);
      const shareText = `Check out ${profileUser?.display_name || profileUser?.username}'s recipes on Forked! They have ${stats?.recipes_count || 0} amazing recipes.`;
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
              Profile
            </Text>
          </View>

          <ErrorState
            title={error || 'User not found'}
            message="This user may not exist or may have been removed."
            retryLabel="Go Back"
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
        <View style={{ 
          width: '100%', 
          height: '100%', 
          backgroundColor: colors.accentPrimary,
          opacity: 0.15,
        }} />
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

      {/* Edit icon overlay when banner exists and viewing own profile */}
      {isViewingOwnProfile && profileUser.cover_url && (
        <View 
          style={{ 
            position: 'absolute', 
            top: SPACING_SM,
            right: SPACING_SM,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            borderRadius: 20,
            padding: 8,
            zIndex: 15,
          }}
        >
          <Ionicons name="pencil" size={16} color={colors.background} />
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

        {/* Overlay action buttons on banner top-right */}
        <View style={{ 
          position: 'absolute',
          top: insets.top + 4,
          right: 4,
          flexDirection: 'row',
          gap: 8,
          zIndex: 20,
        }}>
          {showUpgradeButton && !!onUpgradePress && (
            <View
              onLayout={(e) => setUpgradeWidth(e.nativeEvent.layout.width)}
              style={{ position: 'relative', borderRadius: 24, overflow: 'hidden' }}
            >
              <Button variant="ghost" size="sm" onPress={onUpgradePress}>
                upgrade to pro
              </Button>
              {/* Glimmer overlay */}
              <Animated.View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: -64,
                  width: 64,
                  transform: [{
                    translateX: shineAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, upgradeWidth + 128],
                    }),
                  }],
                }}
              >
                <LinearGradient
                  colors={[
                    'rgba(0,77,10,0)',
                    'rgba(0,77,10,0.1)',
                    'rgba(0,77,10,0)',
                  ]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ flex: 1 }}
                />
              </Animated.View>
            </View>
          )}
          {showBackButton && (
            <TouchableOpacity 
              onPress={() => router.back()}
              style={{ 
                minHeight: 44, 
                minWidth: 44, 
                justifyContent: 'center', 
                alignItems: 'center',
                borderRadius: 22,
              }}
              accessible
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Ionicons name="arrow-back" size={20} color={colors.background} style={{ textShadowColor: 'rgba(0,0,0,0.3)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }} />
            </TouchableOpacity>
          )}
        </View>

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
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
          <Text size="xl" weight="bold" style={{ color: colors.text }}>
            {profileUser.display_name || profileUser.username}
          </Text>

          {/* Settings and Share Icons */}
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            {showSettingsButton && isViewingOwnProfile && (
              <TouchableOpacity
                onPress={onSettingsPress}
                style={{ 
                  minHeight: 44, 
                  minWidth: 44, 
                  justifyContent: 'center', 
                  alignItems: 'center',
                  borderRadius: 22,
                }}
                accessible
                accessibilityRole="button"
                accessibilityLabel="Settings"
              >
                <Ionicons name="settings-outline" size={20} color={colors.text} />
              </TouchableOpacity>
            )}

            {showShareButton && (
              <TouchableOpacity
                onPress={handleShareProfile}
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
                accessibilityLabel="Share profile"
              >
                <Ionicons name="share-outline" size={20} color={colors.text} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        <Text size="sm" style={{ color: colors.textSecondary }}>
          @{profileUser.username}
        </Text>

        {/* Follow Button (if not own profile) */}
        {!isViewingOwnProfile && (
          <View style={{ marginTop: SPACING_SM }}>
            <Button
              onPress={onFollowToggle}
              variant={isFollowing ? 'ghost' : 'primary'}
              size="md"
              loading={isFollowLoading}
              disabled={isFollowLoading}
            >
              {isFollowing ? 'Following' : 'Follow'}
            </Button>
          </View>
        )}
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
              {isBioExpanded ? 'Show less' : 'More'}
            </Text>
          )}
        </TouchableOpacity>
      )}

      {/* Stats Row */}
      <View style={{ 
        paddingHorizontal: SPACING,
        flexDirection: 'row', 
        gap: 28, 
        marginBottom: SPACING,
        paddingBottom: SPACING,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        backgroundColor: colors.background,
      }}>
        <Animated.View style={{ transform: [{ scale: recipesScale }] }}>
          <TouchableOpacity
            style={{ minHeight: 44, minWidth: 44, justifyContent: 'center' }}
            onPress={() => {}}
            onPressIn={() => onStatPressIn(recipesScale)}
            onPressOut={() => onStatPressOut(recipesScale)}
            accessible
            accessibilityRole="button"
            accessibilityLabel={`${stats?.recipes_count ?? 0} recipes`}
          >
            <Text size="lg" weight="bold" style={{ color: colors.text }}>
              {stats?.recipes_count ?? 0}
            </Text>
            <Text size="xs" style={{ color: colors.textSecondary, marginTop: 2, textTransform: 'capitalize' }}>
              Recipes
            </Text>
          </TouchableOpacity>
        </Animated.View>

        <Animated.View style={{ transform: [{ scale: followersScale }] }}>
          <TouchableOpacity
            style={{ minHeight: 44, minWidth: 44, justifyContent: 'center' }}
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
            <Text size="xs" style={{ color: colors.textSecondary, marginTop: 2, textTransform: 'capitalize' }}>
              Followers
            </Text>
          </TouchableOpacity>
        </Animated.View>

        <Animated.View style={{ transform: [{ scale: followingScale }] }}>
          <TouchableOpacity
            style={{ minHeight: 44, minWidth: 44, justifyContent: 'center' }}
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
            <Text size="xs" style={{ color: colors.textSecondary, marginTop: 2, textTransform: 'capitalize' }}>
              Following
            </Text>
          </TouchableOpacity>
        </Animated.View>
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
              {activeSection === 'recipes' ? 'No recipes yet' : `No ${activeSection} yet`}
            </Text>
            <Text size="sm" style={{ color: colors.textSecondary, textAlign: 'center', marginTop: SPACING_SM, lineHeight: 20 }}>
              {isViewingOwnProfile 
                ? activeSection === 'recipes' 
                  ? 'Create your first recipe to get started!'
                  : activeSection === 'remixes'
                  ? 'You haven\'t remixed anything yet'
                  : `You haven't ${activeSection} anything yet`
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
