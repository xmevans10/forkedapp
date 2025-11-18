import { useCallback } from 'react';
import { router } from 'expo-router';
import { ProfileScreen } from '@components/profile';
import { useAuthStore, useRecipeStore } from '@stores';
import { useUserProfileScreen } from '@hooks';
import { usePlacement } from 'expo-superwall';
import { cookingStatsSelector } from '@stores/selectors/cookingModeSelectors';
import { useShallow } from 'zustand/react/shallow';

export default function ProfileScreenTab() {
  const { user: currentUser, isPro } = useAuthStore();
  const username = currentUser?.username;
  const { registerPlacement } = usePlacement();

  // Get cooking stats using stable selector + shallow equality to avoid re-render loops
  const cookingStats = useRecipeStore(cookingStatsSelector, useShallow);

  const {
    profileUser,
    stats,
    recipes,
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

  const handleSettingsPress = useCallback(() => {
    router.push('/settings');
  }, []);

  const handleViewHistoryPress = useCallback(() => {
    router.push('/cooking-history');
  }, []);

  const handleUpgradePress = useCallback(async () => {
    await registerPlacement({ placement: 'upgrade_pro' });
  }, [registerPlacement]);

  return (
    <ProfileScreen
      profileUser={profileUser}
      stats={stats}
      recipes={recipes}
      sectionItems={sectionItems}
      activeSection={activeSection}
      isLoading={isLoading}
      error={error}
      refreshing={refreshing}
      isBioExpanded={isBioExpanded}
      isViewingOwnProfile={isViewingOwnProfile}
      isFollowing={isFollowing}
      isFollowLoading={isFollowLoading}
      showBackButton={false}
      showShareButton={true}
      showSettingsButton={true}
      showUpgradeButton={!isPro}
      onUpgradePress={handleUpgradePress}
      recipesScale={recipesScale}
      followersScale={followersScale}
      followingScale={followingScale}
      cookingStats={cookingStats}
      onViewHistory={handleViewHistoryPress}
      onBioToggle={() => setIsBioExpanded(!isBioExpanded)}
      onRefresh={handleRefresh}
      onSectionChange={setActiveSection}
      onFollowToggle={handleFollowToggle}
      onSettingsPress={handleSettingsPress}
      onRecipePress={handleRecipePress}
      onFollowersPress={handleFollowersPress}
      onFollowingPress={handleFollowingPress}
      onStatPressIn={handleStatPressIn}
      onStatPressOut={handleStatPressOut}
    />
  );
}
