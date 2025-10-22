import React, { useEffect, useCallback } from 'react';
import { View, FlatList, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text, EmptyState, ErrorState } from '@components/base';
import { NotificationItem } from '@components/notifications';
import { useTheme } from '@contexts';
import { useNotificationStore } from '@stores/notificationStore';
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
      Alert.alert('Success', 'All notifications marked as read');
    } catch (error) {
      Alert.alert('Error', 'Failed to mark all notifications as read');
    }
  };

  const renderNotificationItem = ({ item }: { item: any }) => (
    <NotificationItem notification={item} />
  );

  const renderEmptyState = () => (
    <EmptyState
      icon={NotificationsIcon}
      title="All caught up!"
      description="You'll see notifications here when someone likes your recipes, follows you, or remixes your creations."
    />
  );

  const renderErrorState = () => (
    <ErrorState
      title="Failed to load notifications"
      description={error || 'Something went wrong'}
      actionLabel="Try Again"
      onAction={() => {
        clearError();
        handleRefresh();
      }}
    />
  );

  const renderHeader = () => (
    <View style={{
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    }}>
      <Text size="xl" weight="bold" style={{ color: colors.text }}>
        Notifications
      </Text>
      
      {unreadCount > 0 && (
        <TouchableOpacity
          onPress={handleMarkAllAsRead}
          style={{
            paddingHorizontal: 12,
            paddingVertical: 6,
            backgroundColor: colors.accentPrimary,
            borderRadius: 16,
          }}
          activeOpacity={0.7}
        >
          <Text size="sm" weight="medium" style={{ color: '#FFFFFF' }}>
            Mark all read
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );

  if (error && notifications.length === 0) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        {renderHeader()}
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 20 }}>
          {renderErrorState()}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      {renderHeader()}
      
      <FlatList
        data={notifications}
        renderItem={renderNotificationItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ flexGrow: 1 }}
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
                Loading more...
              </Text>
            </View>
          ) : null
        }
      />
    </SafeAreaView>
  );
}
