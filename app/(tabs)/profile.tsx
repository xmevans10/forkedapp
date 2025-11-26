import { useCallback, useMemo, useEffect, useState } from 'react';
import { router } from 'expo-router';
import { ProfileScreen } from '@components/profile';
import { useAuthStore, useRecipeStore } from '@stores';
import { useUserProfileScreen } from '@hooks';
import { calculateCookingStats } from '@stores/selectors/cookingModeSelectors';
import { filterValidCompletionHistoryItems } from '@stores/recipe/utils/completionHistory';
import { usePlacement } from 'expo-superwall';
import { logTelemetry } from '@utils/telemetry';
import { Alert } from 'react-native';
import { syncSubscriptionStatus } from '@services/subscriptionState';
import { SUPERWALL_PLACEMENTS } from '@constants/paywall';

export default function ProfileScreenTab() {
  const { user: currentUser, isPro } = useAuthStore();
  const username = currentUser?.username;
  const [isUpgradeLoading, setIsUpgradeLoading] = useState(false);

  // Refresh subscription status when profile screen mounts
  // This ensures we detect any purchases completed via web checkout
  useEffect(() => {
    if (currentUser?.id && !isPro) {
      syncSubscriptionStatus(currentUser.id).catch(error => {
        console.warn('[Profile] Failed to refresh subscription status:', error);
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

  const { registerPlacement } = usePlacement({
    onDismiss: (_, result) => {
      const dismissTime = new Date().toISOString();
      console.log(`[PAYWALL_DEBUG] [Profile] Paywall dismissed at ${dismissTime}`);
      console.log(`[PAYWALL_DEBUG] [Profile] Dismiss result:`, {
        result,
        resultType: typeof result,
        resultKeys: result ? Object.keys(result) : [],
        fullResult: result,
      });
      logTelemetry('profile_upgrade_flow_dismissed', { result });
    },
    onPresent: (info) => {
      const presentTime = new Date().toISOString();
      console.log(`[PAYWALL_DEBUG] [Profile] ✅ Upgrade paywall presented at ${presentTime}`);
      console.log(`[PAYWALL_DEBUG] [Profile] Presentation info:`, {
        placement: SUPERWALL_PLACEMENTS.UPGRADE_PRO,
        infoType: typeof info,
        infoKeys: info ? Object.keys(info) : [],
        fullInfo: info,
      });
      console.log('[Profile] Upgrade paywall presented:', info);
      logTelemetry('profile_paywall_presented', { placement: SUPERWALL_PLACEMENTS.UPGRADE_PRO, ...info });
    },
    onError: (err) => {
      const errorTime = new Date().toISOString();
      console.error(`[PAYWALL_DEBUG] [Profile] ❌ Upgrade paywall error at ${errorTime}`);
      console.error(`[PAYWALL_DEBUG] [Profile] Error details:`, {
        errorType: typeof err,
        errorMessage: typeof err === 'string' ? err : (err as any)?.message || 'Unknown error',
        errorStack: err instanceof Error ? err.stack : 'No stack trace',
        errorKeys: err ? Object.keys(err) : [],
        fullError: err,
        placement: SUPERWALL_PLACEMENTS.UPGRADE_PRO,
      });
      console.error('[Profile] Upgrade paywall error:', err);
      const errorMessage = typeof err === 'string' ? err : (err as any)?.message || 'Unknown error';
      logTelemetry('profile_paywall_error', { placement: SUPERWALL_PLACEMENTS.UPGRADE_PRO, error: errorMessage });
    },
  });

  const handleUpgradePress = useCallback(async () => {
    const upgradePressTime = new Date().toISOString();
    console.log(`[PAYWALL_DEBUG] [Profile] handleUpgradePress called at ${upgradePressTime}`);
    
    if (!currentUser?.id) {
      console.error(`[PAYWALL_DEBUG] [Profile] ❌ No authenticated user for upgrade`);
      console.error('[Profile] No authenticated user for upgrade');
      return;
    }

    console.log(`[PAYWALL_DEBUG] [Profile] User authenticated: userId=${currentUser.id}`);
    console.log(`[PAYWALL_DEBUG] [Profile] Calling registerPlacement with placement: ${SUPERWALL_PLACEMENTS.UPGRADE_PRO}`);

    try {
      setIsUpgradeLoading(true);
      logTelemetry('profile_upgrade_pressed', { user_id: currentUser.id });
      await registerPlacement({ placement: SUPERWALL_PLACEMENTS.UPGRADE_PRO });
      console.log(`[PAYWALL_DEBUG] [Profile] ✅ registerPlacement completed successfully`);
    } catch (error) {
      console.error(`[PAYWALL_DEBUG] [Profile] ❌ Failed to show upgrade paywall`);
      console.error(`[PAYWALL_DEBUG] [Profile] Error details:`, {
        errorType: error?.constructor?.name || typeof error,
        errorMessage: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : 'No stack trace',
        errorKeys: error ? Object.keys(error) : [],
        fullError: error,
        userId: currentUser.id,
      });
      console.error('[Profile] Failed to show upgrade paywall:', error);
      Alert.alert('Upgrade unavailable', 'Unable to open the paywall right now. Please try again later.');
      logTelemetry('profile_upgrade_paywall_failed', {
        user_id: currentUser.id,
        error: error instanceof Error ? error.message : String(error)
      });
    } finally {
      setIsUpgradeLoading(false);
      console.log(`[PAYWALL_DEBUG] [Profile] Upgrade loading state reset`);
    }
  }, [currentUser?.id, registerPlacement]);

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
