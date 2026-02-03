import { View, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { usePlacement } from 'expo-superwall';
import { useAuthStore } from '@stores/authStore';
import { useState } from 'react';
import { SUPERWALL_PLACEMENTS } from '@constants/paywall';
import { FEATURES } from '@constants/config';

export default function SettingsIndexScreen() {
  const { colors } = useTheme();
  const { isPro } = useAuthStore();
  const { registerPlacement } = usePlacement();
  const [upgradeLoading, setUpgradeLoading] = useState(false);

  const handleBack = () => {
    router.back();
  };

  const handleUpgradePress = async () => {
    try {
      setUpgradeLoading(true);
      await registerPlacement({ placement: SUPERWALL_PLACEMENTS.UPGRADE_PRO });
    } catch (error) {
      console.error('[Settings] Failed to show upgrade paywall:', error);
      Alert.alert('Upgrade unavailable', 'Unable to open the paywall right now. Please try again later.');
    } finally {
      setUpgradeLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={{ flex: 1 }}>
        {/* Header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16 }}>
          <TouchableOpacity onPress={handleBack} style={{ marginRight: 16 }}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text size="lg" weight="bold" style={{ color: colors.text }}>
            settings
          </Text>
        </View>

        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
          <View style={{ paddingHorizontal: 20 }}>
            {/* Premium Section */}
            {!isPro && (
              <>
                <Text size="sm" weight="bold" style={{ color: colors.textSecondary, marginBottom: 8, marginTop: 8, textTransform: 'uppercase' }}>
                  premium
                </Text>
                
                <TouchableOpacity
                  style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.brandPrimaryLight, borderRadius: 8, marginBottom: 12 }}
                  onPress={handleUpgradePress}
                  disabled={upgradeLoading}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Ionicons name="star" size={20} color={colors.brandPrimaryDark} style={{ marginRight: 12 }} />
                    <Text size="sm" weight="bold" style={{ color: colors.brandPrimaryDark }}>
                      {upgradeLoading ? 'opening paywall…' : 'upgrade to pro'}
                    </Text>
                  </View>
                  {upgradeLoading ? (
                    <ActivityIndicator size="small" color={colors.brandPrimaryDark} />
                  ) : (
                    <Ionicons name="chevron-forward" size={16} color={colors.brandPrimaryDark} />
                  )}
                </TouchableOpacity>
              </>
            )}

            {/* Profile Section */}
            <Text size="sm" weight="bold" style={{ color: colors.textSecondary, marginBottom: 8, marginTop: 8, textTransform: 'uppercase' }}>
              profile
            </Text>
            
            {/* Edit Profile */}
            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 12 }}
              onPress={() => router.push('/edit-profile')}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="create-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                <Text size="sm" weight="bold" style={{ color: colors.text }}>
                  edit profile
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
            </TouchableOpacity>

            {/* Settings Section */}
            <Text size="sm" weight="bold" style={{ color: colors.textSecondary, marginBottom: 8, marginTop: 16, textTransform: 'uppercase' }}>
              settings
            </Text>

            {/* Subscription Management */}
            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 12 }}
              onPress={() => router.push('/settings/subscription')}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="card-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                <Text size="sm" weight="bold" style={{ color: colors.text }}>
                  subscription
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
            </TouchableOpacity>
            
            {/* Account Settings */}
            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 12 }}
              onPress={() => router.push('/settings/account')}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="person-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                <Text size="sm" weight="bold" style={{ color: colors.text }}>
                  account
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
            </TouchableOpacity>

            {/* Preferences */}
            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 12 }}
              onPress={() => router.push('/settings/preferences')}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="settings-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                <Text size="sm" weight="bold" style={{ color: colors.text }}>
                  preferences
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
            </TouchableOpacity>

            {/* Security */}
            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 12 }}
              onPress={() => router.push('/settings/security')}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="shield-checkmark-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                <Text size="sm" weight="bold" style={{ color: colors.text }}>
                  security
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
            </TouchableOpacity>

            {/* Notifications */}
            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 12 }}
              onPress={() => router.push('/settings/notifications')}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="notifications-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                <Text size="sm" weight="bold" style={{ color: colors.text }}>
                  notifications
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
            </TouchableOpacity>

            {/* Support Section */}
            <Text size="sm" weight="bold" style={{ color: colors.textSecondary, marginBottom: 8, marginTop: 16, textTransform: 'uppercase' }}>
              support
            </Text>
            
            {/* About */}
            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 12 }}
              onPress={() => router.push('/settings/about')}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="information-circle-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                <Text size="sm" weight="bold" style={{ color: colors.text }}>
                  about
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
            </TouchableOpacity>

            {/* Support */}
            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 12 }}
              onPress={() => router.push('/settings/support')}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="help-circle-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                <Text size="sm" weight="bold" style={{ color: colors.text }}>
                  help & support
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
            </TouchableOpacity>

            {/* Dev-Only Settings */}
            {FEATURES.ENABLE_DEV_SETTINGS && (
              <>
                {/* Test Onboarding (Dev Only) */}
                <TouchableOpacity
                  style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 12 }}
                  onPress={() => {
                    // Navigate with force query parameter to bypass redirect checks
                    console.log('[Settings] Navigating to /onboarding?force=true...');
                    router.push('/onboarding?force=true');
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Ionicons name="play-circle-outline" size={20} color={colors.accentPrimary} style={{ marginRight: 12 }} />
                    <Text size="sm" weight="bold" style={{ color: colors.accentPrimary }}>
                      test onboarding
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.accentPrimary} />
                </TouchableOpacity>

                {/* Migration Test (Dev Only) */}
                <TouchableOpacity
                  style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 12 }}
                  onPress={async () => {
                    try {
                      // Import required modules
                      const { useRecipeStore } = await import('@stores/recipeStore');
                      const { useAuthStore } = await import('@stores/authStore');
                      const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
                      
                      const user = useAuthStore.getState().user;
                      if (!user) {
                        alert('No user found');
                        return;
                      }
                      
                      // Reset migration guard
                      await AsyncStorage.removeItem(`migrated:${user.id}`);
                      // Run migration
                      const result = await useRecipeStore.getState().migrateLocalToDb();
                      
                      alert(`migration complete!\nmigrated: ${result.migrated}\nfailed: ${result.failed}`);
                      
                    } catch (error) {
                      console.error('Migration error:', error);
                      const errorMessage = error instanceof Error ? error.message : String(error);
                      alert('migration failed: ' + errorMessage);
                    }
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Ionicons name="bug-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                    <Text size="sm" weight="bold" style={{ color: colors.text }}>
                      test migration
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
                </TouchableOpacity>

                {/* Clear All Local Storage (Dev Only) */}
                <TouchableOpacity
                  style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 20 }}
                  onPress={async () => {
                    try {
                      // Import required modules
                      const { useRecipeStore } = await import('@stores/recipeStore');
                      const { useAuthStore } = await import('@stores/authStore');
                      const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
                      
                      const user = useAuthStore.getState().user;
                      if (!user) {
                        alert('No user found');
                        return;
                      }
                      
                      // Show confirmation dialog
                      const confirmed = await new Promise((resolve) => {
                        const { Alert } = require('react-native');
                        Alert.alert(
                          'clear all local storage',
                          'this will delete ALL local recipes, drafts, and migration data. this action cannot be undone.',
                          [
                            { text: 'cancel', onPress: () => resolve(false) },
                            { text: 'clear all', style: 'destructive', onPress: () => resolve(true) }
                          ]
                        );
                      });
                      
                      if (!confirmed) return;
                      
                      // Clear all local storage
                      await AsyncStorage.clear();

                      // Clear recipe store state
                      useRecipeStore.setState({
                        savedRecipes: [],
                        generatedRecipes: [],
                        currentRecipe: null,
                        syncQueue: [],
                        quarantinedRecipes: [],
                        likedRecipeIds: []
                      });

                      // Reset migration guard
                      await AsyncStorage.removeItem(`migrated:${user.id}`);
                      
                      alert('✅ all local storage cleared successfully!\n\napp will need to restart to see changes.');
                      
                    } catch (error) {
                      console.error('Clear storage error:', error);
                      const errorMessage = error instanceof Error ? error.message : String(error);
                      alert('failed to clear storage: ' + errorMessage);
                    }
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Ionicons name="trash-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                    <Text size="sm" weight="bold" style={{ color: colors.text }}>
                      clear all local storage
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
                </TouchableOpacity>
              </>
            )}
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
