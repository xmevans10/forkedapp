import React, { useState, useEffect } from 'react';
import { View, ScrollView, TouchableOpacity, Switch, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAuthStore } from '@stores';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
  type NotificationPreferences
} from '@services/notifications';
import {
  getNotificationPermissions,
  requestNotificationPermissions,
  scheduleLocalNotification,
  type NotificationPermissionStatus
} from '@services/pushNotifications';
import { supabase } from '@services/supabase';
import { Button } from '@components/base';
import { BOT_USER_ID } from '@constants/config';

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
  const [inAppNotificationLoading, setInAppNotificationLoading] = useState(false);
  const [pushNotificationLoading, setPushNotificationLoading] = useState(false);
  const [notificationTestError, setNotificationTestError] = useState<string | null>(null);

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

  const handleTestInAppNotification = async () => {
    if (!user?.id) {
      Alert.alert('Error', 'You must be logged in to test notifications');
      return;
    }

    setInAppNotificationLoading(true);
    setNotificationTestError(null);

    try {
      // Step 1: Find xmevans10 user directly from database
      const { data: targetUserData, error: userError } = await supabase
        .from('users')
        .select('id, username, display_name')
        .eq('username', 'xmevans10')
        .single();

      if (userError || !targetUserData) {
        throw new Error(`Could not find user xmevans10: ${userError?.message || 'User not found'}`);
      }

      const targetUserId = targetUserData.id;

      // Step 1.5: If current user IS xmevans10, find another user to act as the "liker"
      let actorUserId = user.id;
      if (targetUserId === user.id) {
        // Try to find bot user first
        const { data: botUser } = await supabase
          .from('users')
          .select('id')
          .eq('id', BOT_USER_ID)
          .single();
        
        if (botUser) {
          actorUserId = botUser.id;
        } else {
          // If bot user doesn't exist, find any other user
          const { data: otherUsers } = await supabase
            .from('users')
            .select('id')
            .neq('id', targetUserId)
            .limit(1);
          
          if (!otherUsers || otherUsers.length === 0) {
            throw new Error('Cannot test: Need at least one other user in the system to act as the liker');
          }
          
          actorUserId = otherUsers[0].id;
        }
      }

      // Step 2: Get one of their published recipes
      const { data: recipes, error: recipesError } = await supabase
        .from('recipes')
        .select('id, title')
        .eq('user_id', targetUserId)
        .eq('is_public', true)
        .order('created_at', { ascending: false })
        .limit(1);

      if (recipesError || !recipes || recipes.length === 0) {
        throw new Error(`xmevans10 has no published recipes: ${recipesError?.message || 'No recipes found'}`);
      }

      const recipeToLike = recipes[0];

      // Step 3: Delete any existing like from the actor user first
      await supabase
        .from('likes')
        .delete()
        .eq('recipe_id', recipeToLike.id)
        .eq('user_id', actorUserId);

      // Small delay to ensure database consistency
      await new Promise(resolve => setTimeout(resolve, 100));

      // Step 4: Directly INSERT a like record as the actor user
      const { error: likeError } = await supabase
        .from('likes')
        .insert([{
          recipe_id: recipeToLike.id,
          user_id: actorUserId,
        }]);

      if (likeError) {
        throw new Error(`Failed to insert like: ${likeError.message}`);
      }

      // Step 5: Manually create notification for xmevans10
      const { error: notificationError } = await supabase.rpc('create_notification_for_like', {
        p_recipe_id: recipeToLike.id,
        p_actor_id: actorUserId,
        p_user_id: targetUserId,
      }).catch(() => {
        return { error: 'RPC_NOT_FOUND' };
      });

      // If RPC failed, manually create notification
      if (notificationError) {
        const { error: manualNotificationError } = await supabase
          .from('notifications')
          .insert([{
            user_id: targetUserId, // xmevans10 will receive this
            type: 'like',
            actor_id: actorUserId, // The bot/other user who "liked" it
            recipe_id: recipeToLike.id,
            is_read: false,
          }]);

        if (manualNotificationError) {
          console.warn('Could not create notification automatically:', manualNotificationError);
        }
      }

      Alert.alert(
        'Success',
        `Created a like on recipe "${recipeToLike.title}" by xmevans10 (as ${targetUserId === user.id ? 'another user' : 'you'}). Check your notifications tab to see the in-app notification!`,
        [{ text: 'OK' }]
      );
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      setNotificationTestError(errorMessage);
      Alert.alert('Error', `Failed to test in-app notification: ${errorMessage}`);
      console.error('[Notifications Settings] In-app notification test error:', error);
    } finally {
      setInAppNotificationLoading(false);
    }
  };

  const handleTestPushNotification = async () => {
    setPushNotificationLoading(true);
    setNotificationTestError(null);

    try {
      // Schedule a local notification that appears in 2 seconds
      const identifier = await scheduleLocalNotification(
        'Test Push Notification',
        'This is a test push notification from the notifications settings!',
        2
      );

      if (!identifier) {
        throw new Error('Failed to schedule notification. Make sure push notifications are enabled.');
      }

      Alert.alert(
        'Success',
        'Test push notification scheduled! It should appear in 2 seconds.',
        [{ text: 'OK' }]
      );
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      setNotificationTestError(errorMessage);
      Alert.alert('Error', `Failed to test push notification: ${errorMessage}`);
      console.error('[Notifications Settings] Push notification test error:', error);
    } finally {
      setPushNotificationLoading(false);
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
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 16 }}>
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

            {/* Info */}
            <View style={{ backgroundColor: colors.backgroundSecondary, borderRadius: 8, padding: 16, marginBottom: 20 }}>
              <Text size="sm" style={{ color: colors.textSecondary, textAlign: 'center' }}>
                Push notifications respect your device settings and will only be sent when you're not in Do Not Disturb mode.
              </Text>
            </View>

            {/* Testing Section */}
            <Text size="sm" weight="bold" style={{ color: colors.textSecondary, marginBottom: 8, marginTop: 8, textTransform: 'uppercase' }}>
              testing
            </Text>

            <View style={{ backgroundColor: colors.backgroundSecondary, borderRadius: 8, padding: 16, marginBottom: 12 }}>
              {notificationTestError && (
                <View style={{ backgroundColor: colors.error + '20', borderRadius: 8, padding: 12, marginBottom: 12 }}>
                  <Text size="sm" style={{ color: colors.error }}>
                    {notificationTestError}
                  </Text>
                </View>
              )}

              <Button
                variant="primary"
                size="md"
                onPress={handleTestInAppNotification}
                style={{ marginBottom: 12 }}
                disabled={inAppNotificationLoading || !user?.id}
              >
                {inAppNotificationLoading ? 'Testing...' : 'Test In-App Notification'}
              </Button>

              <Text size="xs" style={{ color: colors.textSecondary, marginBottom: 16 }}>
                Likes a recipe from @xmevans10 to trigger an in-app notification. Check the notifications tab after running.
              </Text>

              <Button
                variant="primary"
                size="md"
                onPress={handleTestPushNotification}
                style={{ marginBottom: 12 }}
                disabled={pushNotificationLoading}
              >
                {pushNotificationLoading ? 'Scheduling...' : 'Test Push Notification'}
              </Button>

              <Text size="xs" style={{ color: colors.textSecondary }}>
                Schedules a local push notification that appears in 2 seconds.
              </Text>
            </View>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

