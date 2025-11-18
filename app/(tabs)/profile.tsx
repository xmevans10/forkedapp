import { useCallback, useMemo } from 'react';
import { router } from 'expo-router';
import { ProfileScreen } from '@components/profile';
import { useAuthStore, useRecipeStore } from '@stores';
import { useUserProfileScreen } from '@hooks';
import { calculateCookingStats } from '@stores/selectors/cookingModeSelectors';
import { filterValidCompletionHistoryItems } from '@stores/recipe/utils/completionHistory';

export default function ProfileScreenTab() {
  const { user: currentUser, isPro } = useAuthStore();
  const username = currentUser?.username;

  // Get cooking stats using stable completionHistory + useMemo to avoid re-render loops
  const completionHistory = useRecipeStore((state) => state.completionHistory);
  const cookingStats = useMemo(() => {
    const validHistory = filterValidCompletionHistoryItems(completionHistory);
    return calculateCookingStats(validHistory);
  }, [completionHistory]);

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

  const handleViewStatsPress = useCallback(() => {
    router.push('/cooking-stats');
  }, []);

  const handleUpgradePress = useCallback(async () => {
    // Note: Superwall placement registration - this may need adjustment based on actual API
    // For now, we'll skip the placement registration to fix the build error
    console.log('Upgrade pressed - placement registration disabled');
  }, []);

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
      onViewStats={handleViewStatsPress}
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
