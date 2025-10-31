import React, { useState, useEffect } from 'react';
import { View, ScrollView, TouchableOpacity, Switch, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAuthStore } from '@stores';
import {
  getNotificationPermissions,
  requestNotificationPermissions,
  getNotificationPreferences,
  updateNotificationPreferences,
  type NotificationPermissionStatus,
  type NotificationPreferences
} from '@services/notifications';

export default function NotificationSettingsScreen() {
  const { colors } = useTheme();
  const { user } = useAuthStore();
  const [permissionStatus, setPermissionStatus] = useState<NotificationPermissionStatus>('not-determined');
  const [preferences, setPreferences] = useState<NotificationPreferences>({
    push_enabled: true,
    likes_enabled: true,
    comments_enabled: true,
    follows_enabled: true,
    remixes_enabled: true,
    recipe_ready_enabled: true,
    weekly_digest_enabled: false,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadNotificationSettings();
  }, [user]);

  const loadNotificationSettings = async () => {
    if (!user) return;

    try {
      setLoading(true);

      // Check permission status
      const permission = await getNotificationPermissions();
      setPermissionStatus(permission);

      // Load user preferences
      const prefs = await getNotificationPreferences(user.id);
      if (prefs) {
        setPreferences(prefs);
      }
    } catch (error) {
      console.error('Error loading notification settings:', error);
      Alert.alert('Error', 'Failed to load notification settings');
    } finally {
      setLoading(false);
    }
  };

  const handlePermissionRequest = async () => {
    try {
      const newStatus = await requestNotificationPermissions();
      setPermissionStatus(newStatus);

      if (newStatus === 'granted') {
        Alert.alert('Success', 'Push notifications have been enabled!');
      } else {
        Alert.alert('Permission Required', 'Push notifications require permission to work. You can enable them in your device settings.');
      }
    } catch (error) {
      console.error('Error requesting permissions:', error);
      Alert.alert('Error', 'Failed to request notification permissions');
    }
  };

  const updatePreference = async (key: keyof NotificationPreferences, value: boolean) => {
    if (!user) return;

    try {
      const updatedPreferences = { ...preferences, [key]: value };
      setPreferences(updatedPreferences);

      const success = await updateNotificationPreferences(user.id, { [key]: value });
      if (!success) {
        // Revert on failure
        setPreferences(preferences);
        Alert.alert('Error', 'Failed to update notification preferences');
      }
    } catch (error) {
      console.error('Error updating preference:', error);
      setPreferences(preferences);
      Alert.alert('Error', 'Failed to update notification preferences');
    }
  };

  const handleBack = () => {
    router.back();
  };

  const getPermissionStatusText = () => {
    switch (permissionStatus) {
      case 'granted':
        return 'Enabled';
      case 'denied':
        return 'Disabled';
      case 'provisional':
        return 'Limited';
      default:
        return 'Not requested';
    }
  };

  const getPermissionStatusColor = () => {
    switch (permissionStatus) {
      case 'granted':
        return colors.success || '#4CAF50';
      case 'denied':
        return colors.error || '#F44336';
      case 'provisional':
        return colors.warning || '#FF9800';
      default:
        return colors.textSecondary;
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Text size="base" style={{ color: colors.textSecondary }}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={{ flex: 1 }}>
        {/* Header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16 }}>
          <TouchableOpacity onPress={handleBack} style={{ marginRight: 16 }}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text size="lg" weight="bold" style={{ color: colors.text }}>
            notifications
          </Text>
        </View>

        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
          <View style={{ paddingHorizontal: 20 }}>
            {/* Push Notifications Permission */}
            <Text size="sm" weight="bold" style={{ color: colors.textSecondary, marginBottom: 8, marginTop: 8, textTransform: 'uppercase' }}>
              push notifications
            </Text>

            <View style={{ backgroundColor: colors.backgroundSecondary, borderRadius: 8, padding: 16, marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text size="base" weight="bold" style={{ color: colors.text, marginBottom: 4 }}>
                    Push Notifications
                  </Text>
                  <Text size="sm" style={{ color: colors.textSecondary }}>
                    Receive notifications on your device
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={handlePermissionRequest}
                  style={{
                    backgroundColor: getPermissionStatusColor(),
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 16,
                    flexDirection: 'row',
                    alignItems: 'center',
                  }}
                >
                  <Text size="xs" weight="bold" style={{ color: colors.white, marginRight: 4 }}>
                    {getPermissionStatusText()}
                  </Text>
                  <Ionicons name="chevron-forward" size={12} color={colors.white} />
                </TouchableOpacity>
              </View>

              {permissionStatus !== 'granted' && (
                <TouchableOpacity
                  onPress={handlePermissionRequest}
                  style={{
                    backgroundColor: colors.accentPrimary,
                    paddingVertical: 12,
                    borderRadius: 8,
                    alignItems: 'center',
                  }}
                >
                  <Text size="sm" weight="bold" style={{ color: colors.white }}>
                    Enable Push Notifications
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Notification Types */}
            <Text size="sm" weight="bold" style={{ color: colors.textSecondary, marginBottom: 8, marginTop: 16, textTransform: 'uppercase' }}>
              notification types
            </Text>

            {/* Likes */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <Ionicons name="heart-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                <View style={{ flex: 1 }}>
                  <Text size="base" weight="bold" style={{ color: colors.text }}>
                    Likes
                  </Text>
                  <Text size="sm" style={{ color: colors.textSecondary }}>
                    When someone likes your recipes
                  </Text>
                </View>
              </View>
              <Switch
                value={preferences.likes_enabled}
                onValueChange={(value) => updatePreference('likes_enabled', value)}
                trackColor={{ false: colors.border, true: colors.accentPrimary }}
                thumbColor={preferences.likes_enabled ? colors.white : colors.textSecondary}
              />
            </View>

            {/* Comments */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <Ionicons name="chatbubble-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                <View style={{ flex: 1 }}>
                  <Text size="base" weight="bold" style={{ color: colors.text }}>
                    Comments
                  </Text>
                  <Text size="sm" style={{ color: colors.textSecondary }}>
                    When someone comments on your recipes
                  </Text>
                </View>
              </View>
              <Switch
                value={preferences.comments_enabled}
                onValueChange={(value) => updatePreference('comments_enabled', value)}
                trackColor={{ false: colors.border, true: colors.accentPrimary }}
                thumbColor={preferences.comments_enabled ? colors.white : colors.textSecondary}
              />
            </View>

            {/* Follows */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <Ionicons name="person-add-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                <View style={{ flex: 1 }}>
                  <Text size="base" weight="bold" style={{ color: colors.text }}>
                    Follows
                  </Text>
                  <Text size="sm" style={{ color: colors.textSecondary }}>
                    When someone starts following you
                  </Text>
                </View>
              </View>
              <Switch
                value={preferences.follows_enabled}
                onValueChange={(value) => updatePreference('follows_enabled', value)}
                trackColor={{ false: colors.border, true: colors.accentPrimary }}
                thumbColor={preferences.follows_enabled ? colors.white : colors.textSecondary}
              />
            </View>

            {/* Remixes */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <Ionicons name="git-branch-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                <View style={{ flex: 1 }}>
                  <Text size="base" weight="bold" style={{ color: colors.text }}>
                    Remixes
                  </Text>
                  <Text size="sm" style={{ color: colors.textSecondary }}>
                    When someone remixes your recipes
                  </Text>
                </View>
              </View>
              <Switch
                value={preferences.remixes_enabled}
                onValueChange={(value) => updatePreference('remixes_enabled', value)}
                trackColor={{ false: colors.border, true: colors.accentPrimary }}
                thumbColor={preferences.remixes_enabled ? colors.white : colors.textSecondary}
              />
            </View>

            {/* Recipe Ready */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <Ionicons name="checkmark-circle-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                <View style={{ flex: 1 }}>
                  <Text size="base" weight="bold" style={{ color: colors.text }}>
                    Recipe Ready
                  </Text>
                  <Text size="sm" style={{ color: colors.textSecondary }}>
                    When your AI-generated recipes are ready
                  </Text>
                </View>
              </View>
              <Switch
                value={preferences.recipe_ready_enabled}
                onValueChange={(value) => updatePreference('recipe_ready_enabled', value)}
                trackColor={{ false: colors.border, true: colors.accentPrimary }}
                thumbColor={preferences.recipe_ready_enabled ? colors.white : colors.textSecondary}
              />
            </View>

            {/* Weekly Digest */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <Ionicons name="calendar-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                <View style={{ flex: 1 }}>
                  <Text size="base" weight="bold" style={{ color: colors.text }}>
                    Weekly Digest
                  </Text>
                  <Text size="sm" style={{ color: colors.textSecondary }}>
                    Weekly summary of your activity
                  </Text>
                </View>
              </View>
              <Switch
                value={preferences.weekly_digest_enabled}
                onValueChange={(value) => updatePreference('weekly_digest_enabled', value)}
                trackColor={{ false: colors.border, true: colors.accentPrimary }}
                thumbColor={preferences.weekly_digest_enabled ? colors.white : colors.textSecondary}
              />
            </View>

            {/* Info */}
            <View style={{ backgroundColor: colors.backgroundSecondary, borderRadius: 8, padding: 16, marginBottom: 20 }}>
              <Text size="sm" style={{ color: colors.textSecondary, textAlign: 'center' }}>
                Push notifications respect your device settings and will only be sent when you're not in Do Not Disturb mode.
              </Text>
            </View>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
