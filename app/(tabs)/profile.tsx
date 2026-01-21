import { useCallback, useMemo, useEffect, useState } from 'react';
import { router } from 'expo-router';
import { ProfileScreen } from '@components/profile';
import { useAuthStore, useRecipeStore } from '@stores';
import { useUserProfileScreen } from '@hooks';
import { calculateCookingStats } from '@stores/selectors/cookingModeSelectors';
import { filterValidCompletionHistoryItems } from '@stores/recipe/utils/completionHistory';
import { logTelemetry } from '@utils/telemetry';
import { Alert } from 'react-native';
import { syncSubscriptionStatus } from '@services/subscriptionState';
import { log } from '@lib/logger';

export default function ProfileScreenTab() {
  const { user: currentUser, isPro } = useAuthStore();
  const username = currentUser?.username;
  const [isUpgradeLoading, setIsUpgradeLoading] = useState(false);

  // Refresh subscription status when profile screen mounts
  // This ensures we detect any purchases completed via web checkout
  useEffect(() => {
    if (currentUser?.id && !isPro) {
      syncSubscriptionStatus(currentUser.id).catch(error => {
        log.warn('[Profile] Failed to refresh subscription status', { error: error instanceof Error ? error.message : String(error) });
      });
    }
  }, [currentUser?.id, isPro]);

  // Get cooking stats using stable completionHistory + useMemo to avoid re-render loops
  const completionHistory = useRecipeStore((state) => state.completionHistory);
  const cookingStats = useMemo(() => {
    const validHistory = filterValidCompletionHistoryItems(completionHistory);
    return calculateCookingStats(validHistory);
  }, [completionHistory]);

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

  const handleUpgradePress = useCallback(() => {
    log.debug('[Profile] handleUpgradePress called');
    
    if (!currentUser?.id) {
      log.error('[Profile] No authenticated user for upgrade');
      return;
    }

    logTelemetry('profile_upgrade_pressed', { user_id: currentUser.id });
    router.push('/paywall');
  }, [currentUser?.id]);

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
      showBackButton={false}
      showShareButton={true}
      showSettingsButton={true}
      showUpgradeButton={!isPro}
      upgradeButtonLoading={isUpgradeLoading}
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
