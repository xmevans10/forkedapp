import { useCallback, useState } from 'react';
import { useLocalSearchParams, router } from 'expo-router';
import { ProfileScreen } from '@components/profile';
import { useUserProfileScreen } from '@hooks';
import { useAuthStore } from '@stores';
import { usePlacement } from 'expo-superwall';
import { Alert } from 'react-native';
import { SUPERWALL_PLACEMENTS } from '@constants/paywall';

export default function UserProfilePage() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const { isPro } = useAuthStore();
  const { registerPlacement } = usePlacement();
  const [isUpgradeLoading, setIsUpgradeLoading] = useState(false);

  const {
    profileUser,
    stats,
    sectionItems,
    activeSection,
    setActiveSection,
    isLoading,
    error,
    isViewingOwnProfile,
    isBioExpanded,
    setIsBioExpanded,
    refreshing,
    handleRefresh,
    recipesScale,
    followersScale,
    followingScale,
    handleStatPressIn,
    handleStatPressOut,
    isFollowing,
    isFollowLoading,
    handleFollowToggle,
    cookingStats,
  } = useUserProfileScreen(username);

  const handleRecipePress = useCallback((recipe: any) => {
    router.push(`/recipe/${recipe.id}`);
  }, []);

  const handleFollowersPress = useCallback(() => {
    if (profileUser) {
      router.push(`/followers-following/${profileUser.id}?tab=followers`);
    }
  }, [profileUser]);

  const handleFollowingPress = useCallback(() => {
    if (profileUser) {
      router.push(`/followers-following/${profileUser.id}?tab=following`);
    }
  }, [profileUser]);

  const handleUpgradePress = useCallback(async () => {
    try {
      setIsUpgradeLoading(true);
      await registerPlacement({ placement: SUPERWALL_PLACEMENTS.UPGRADE_PRO });
    } catch (error) {
      console.error('[UserProfile] Failed to show upgrade paywall:', error);
      Alert.alert('Upgrade unavailable', 'Unable to open the paywall right now. Please try again later.');
    } finally {
      setIsUpgradeLoading(false);
    }
  }, [registerPlacement]);

  const handleViewHistoryPress = useCallback(() => {
    if (profileUser) {
      router.push(`/user/${profileUser.username}/cooking-history`);
    }
  }, [profileUser]);

  return (
    <ProfileScreen
      profileUser={profileUser}
      stats={stats}
      sectionItems={sectionItems}
      activeSection={activeSection}
      isLoading={isLoading}
      error={error}
      refreshing={refreshing}
      isBioExpanded={isBioExpanded}
      isViewingOwnProfile={isViewingOwnProfile}
      isFollowing={isFollowing}
      isFollowLoading={isFollowLoading}
      showBackButton={true}
      showShareButton={true}
      showSettingsButton={false}
      showUpgradeButton={isViewingOwnProfile && !isPro}
      upgradeButtonLoading={isViewingOwnProfile ? isUpgradeLoading : false}
      onUpgradePress={handleUpgradePress}
      onViewHistory={handleViewHistoryPress}
      cookingStats={cookingStats || undefined}
      recipesScale={recipesScale}
      followersScale={followersScale}
      followingScale={followingScale}
      onBioToggle={() => setIsBioExpanded(!isBioExpanded)}
      onRefresh={handleRefresh}
      onSectionChange={setActiveSection}
      onFollowToggle={handleFollowToggle}
      onRecipePress={handleRecipePress}
      onFollowersPress={handleFollowersPress}
      onFollowingPress={handleFollowingPress}
      onStatPressIn={handleStatPressIn}
      onStatPressOut={handleStatPressOut}
    />
  );
}
