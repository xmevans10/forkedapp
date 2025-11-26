import { useEffect, useCallback } from 'react';
import { View, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text, EmptyState, ErrorState } from '@components/base';
import { NotificationItem } from '@components/notifications';
import { useTheme } from '@contexts';
import { useNotificationStore } from '@stores/notificationStore';
import { type Notification as AppNotification } from '@services/notifications';
import { useAuthStore } from '@stores/authStore';

// Icon component for EmptyState
const NotificationsIcon = ({ size, color }: { size: number; color: string; strokeWidth?: number }) => (
  <Ionicons name="notifications-outline" size={size} color={color} />
);

export default function NotificationsScreen() {
  const { colors } = useTheme();
  const { user } = useAuthStore();
  const {
    notifications,
    unreadCount,
    isLoading,
    hasMore,
    error,
    fetchNotifications,
    markAllAsRead,
    clearNotifications,
    refreshUnreadCount,
    clearError,
  } = useNotificationStore();

  useEffect(() => {
    if (user) {
      fetchNotifications(true);
      refreshUnreadCount();
    }
  }, [user, fetchNotifications, refreshUnreadCount]);

  const handleRefresh = useCallback(() => {
    if (user) {
      fetchNotifications(true);
      refreshUnreadCount();
    }
  }, [user, fetchNotifications, refreshUnreadCount]);

  const handleLoadMore = useCallback(() => {
    if (user && hasMore && !isLoading) {
      fetchNotifications(false);
    }
  }, [user, hasMore, isLoading, fetchNotifications]);

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0) return;

    try {
      await markAllAsRead();
      Alert.alert('all caught up!', 'all notifications marked as read ✨');
    } catch (error) {
      Alert.alert('oops!', 'couldn\'t mark all as read');
    }
  };

  const handleClearNotifications = async () => {
    if (notifications.length === 0) return;

    Alert.alert(
      'clear all notifications?',
      'this will permanently delete all your notifications. this action cannot be undone.',
      [
        {
          text: 'cancel',
          style: 'cancel',
        },
        {
          text: 'clear all',
          style: 'destructive',
          onPress: async () => {
            try {
              await clearNotifications();
              Alert.alert('all clear!', 'all notifications have been deleted ✨');
            } catch (error) {
              Alert.alert('oops!', 'couldn\'t clear notifications');
            }
          },
        },
      ]
    );
  };

  const renderNotificationItem = ({ item }: { item: AppNotification }) => (
    <NotificationItem notification={item} />
  );

  const renderEmptyState = () => (
    <EmptyState
      icon={NotificationsIcon}
      title="all caught up!"
      description="you'll see notifications here when someone likes your recipes, follows you, or remixes your creations ✨"
    />
  );

  const renderErrorState = () => (
    <ErrorState
      title="couldn't load notifications"
      message={error || 'something went wrong'}
      retryLabel="try again"
      onRetry={() => {
        clearError();
        handleRefresh();
      }}
    />
  );

  if (error && notifications.length === 0) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 20 }}>
          {renderErrorState()}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      {/* Notifications List */}
      <FlashList<AppNotification>
        data={notifications as AppNotification[]}
        renderItem={renderNotificationItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 8 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isLoading && notifications.length === 0}
            onRefresh={handleRefresh}
            tintColor={colors.accentPrimary}
            colors={[colors.accentPrimary]}
          />
        }
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={!isLoading ? renderEmptyState : null}
        ListFooterComponent={
          isLoading && notifications.length > 0 ? (
            <View style={{ padding: 20, alignItems: 'center' }}>
              <Text size="sm" style={{ color: colors.textSecondary }}>
                loading more...
              </Text>
            </View>
          ) : null
        }
      />
    </SafeAreaView>
  );
}
