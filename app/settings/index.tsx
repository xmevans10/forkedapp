import { View, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

export default function SettingsIndexScreen() {
  const { colors } = useTheme();

  const handleBack = () => {
    router.back();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flex: 1 }}>
        {/* Header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16 }}>
          <TouchableOpacity onPress={handleBack} style={{ marginRight: 16 }}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text size="lg" weight="bold" style={{ color: colors.text }}>
            Settings
          </Text>
        </View>

        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
          <View style={{ paddingHorizontal: 20 }}>
            {/* Account Settings */}
            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 12 }}
              onPress={() => router.push('/settings/account')}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="person-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                <Text size="sm" weight="bold" style={{ color: colors.text }}>
                  Account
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
                  Preferences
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
                  Security
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
            </TouchableOpacity>

            {/* About */}
            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 12 }}
              onPress={() => router.push('/settings/about')}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="information-circle-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                <Text size="sm" weight="bold" style={{ color: colors.text }}>
                  About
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
                  Help & Support
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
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
                  console.log('✅ Migration guard cleared');
                  
                  // Run migration
                  const result = await useRecipeStore.getState().migrateLocalToDb();
                  console.log('Migration result:', result);
                  
                  alert(`Migration complete!\nMigrated: ${result.migrated}\nFailed: ${result.failed}`);
                  
                } catch (error) {
                  console.error('Migration error:', error);
                  alert('Migration failed: ' + error.message);
                }
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="bug-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                <Text size="sm" weight="bold" style={{ color: colors.text }}>
                  Test Migration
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
                      'Clear All Local Storage',
                      'This will delete ALL local recipes, drafts, and migration data. This action cannot be undone.',
                      [
                        { text: 'Cancel', onPress: () => resolve(false) },
                        { text: 'Clear All', style: 'destructive', onPress: () => resolve(true) }
                      ]
                    );
                  });
                  
                  if (!confirmed) return;
                  
                  // Clear all local storage
                  await AsyncStorage.clear();
                  console.log('✅ All local storage cleared');
                  
                  // Clear recipe store state
                  useRecipeStore.setState({
                    savedRecipes: [],
                    generatedRecipes: [],
                    currentRecipe: null,
                    syncQueue: [],
                    quarantinedRecipes: [],
                    likedRecipeIds: []
                  });
                  console.log('✅ Recipe store cleared');
                  
                  // Reset migration guard
                  await AsyncStorage.removeItem(`migrated:${user.id}`);
                  console.log('✅ Migration guard cleared');
                  
                  alert('✅ All local storage cleared successfully!\n\nApp will need to restart to see changes.');
                  
                } catch (error) {
                  console.error('Clear storage error:', error);
                  alert('Failed to clear storage: ' + error.message);
                }
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="trash-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                <Text size="sm" weight="bold" style={{ color: colors.text }}>
                  Clear All Local Storage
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
