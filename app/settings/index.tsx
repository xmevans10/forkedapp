import { View, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { usePlacement } from 'expo-superwall';
import { useAuthStore } from '@stores/authStore';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function SettingsIndexScreen() {
  const { colors } = useTheme();
  const { isPro } = useAuthStore();
  const { registerPlacement } = usePlacement();

  const handleBack = () => {
    router.back();
  };

  const handleUpgradePress = async () => {
    await registerPlacement({ placement: 'upgrade_pro' });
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
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Ionicons name="star" size={20} color={colors.brandPrimaryDark} style={{ marginRight: 12 }} />
                    <Text size="sm" weight="bold" style={{ color: colors.brandPrimaryDark }}>
                      upgrade to pro
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.brandPrimaryDark} />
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

            {/* Test Onboarding (Dev Only) */}
            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 12 }}
              onPress={async () => {
                // Set a flag to bypass onboarding redirect checks
                console.log('[Settings] Setting forceOnboarding flag...');
                await AsyncStorage.setItem('forceOnboarding', 'true');
                const verify = await AsyncStorage.getItem('forceOnboarding');
                console.log('[Settings] Flag set, verified:', verify);
                console.log('[Settings] Navigating to /onboarding...');
                router.push('/onboarding');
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
                  alert('migration failed: ' + error.message);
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
                  alert('failed to clear storage: ' + error.message);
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
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
