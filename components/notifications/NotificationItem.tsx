import React from 'react';
import { View, Pressable, Text as RNText } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '@contexts';
import { useNotificationStore } from '@stores/notificationStore';
import type { NotificationWithDetails } from '@services/notifications';

export interface NotificationItemProps {
  notification: NotificationWithDetails;
  onPress?: () => void;
}

const getNotificationIcon = (type: string) => {
  switch (type) {
    case 'follow':
      return 'person-add';
    case 'like':
      return 'heart';
    case 'remix':
      return 'git-branch';
    case 'comment':
      return 'chatbubble';
    default:
      return 'notifications';
  }
};

const getNotificationColor = (type: string) => {
  switch (type) {
    case 'follow':
      return '#4CAF50';
    case 'like':
      return '#F44336';
    case 'remix':
      return '#FF9800';
    case 'comment':
      return '#2196F3';
    default:
      return '#666666';
  }
};

const formatTimestamp = (timestamp: string): string => {
  const now = new Date();
  const notificationTime = new Date(timestamp);
  const diffInSeconds = Math.floor((now.getTime() - notificationTime.getTime()) / 1000);

  if (diffInSeconds < 60) {
    return 'now';
  } else if (diffInSeconds < 3600) {
    const minutes = Math.floor(diffInSeconds / 60);
    return `${minutes}m`;
  } else if (diffInSeconds < 86400) {
    const hours = Math.floor(diffInSeconds / 3600);
    return `${hours}h`;
  } else if (diffInSeconds < 604800) {
    const days = Math.floor(diffInSeconds / 86400);
    return `${days}d`;
  } else {
    return notificationTime.toLocaleDateString();
  }
};

export const NotificationItem: React.FC<NotificationItemProps> = ({
  notification,
  onPress,
}) => {
  const { colors } = useTheme();
  const router = useRouter();
  const { markAsRead } = useNotificationStore();

  const handlePress = async () => {
    // Mark as read if unread
    if (!notification.is_read) {
      await markAsRead(notification.id);
    }

    // Navigate based on notification type
    switch (notification.type) {
      case 'follow':
        router.push(`/user/${notification.actor_username}`);
        break;
      case 'like':
      case 'remix':
        if (notification.recipe_id) {
          router.push(`/recipe/${notification.recipe_id}`);
        }
        break;
      case 'comment':
        if (notification.recipe_id) {
          router.push(`/recipe/${notification.recipe_id}`);
        }
        break;
    }

    onPress?.();
  };

  const iconName = getNotificationIcon(notification.type);
  const iconColor = getNotificationColor(notification.type);
  const timestamp = formatTimestamp(notification.created_at);

  return (
    <Pressable
      onPress={handlePress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'flex-start',
        padding: 16,
        backgroundColor: notification.is_read ? colors.background : colors.backgroundSecondary,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      {/* Actor Avatar */}
      <View style={{ marginRight: 12 }}>
        <View style={{ 
          width: 48, 
          height: 48, 
          borderRadius: 24, 
          backgroundColor: colors.backgroundSecondary,
          overflow: 'hidden',
          position: 'relative',
        }}>
          {notification.actor_avatar_url ? (
            <Image 
              source={{ uri: notification.actor_avatar_url }} 
              style={{ width: '100%', height: '100%' }} 
              contentFit="cover" 
            />
          ) : (
            <View style={{ 
              flex: 1, 
              justifyContent: 'center', 
              alignItems: 'center',
              backgroundColor: colors.backgroundSecondary,
            }}>
              <RNText style={{ 
                fontSize: 18, 
                fontWeight: '600', 
                color: colors.textSecondary,
              }}>
                {notification.actor_display_name?.[0]?.toUpperCase() || 
                 notification.actor_username?.[0]?.toUpperCase() || '?'}
              </RNText>
            </View>
          )}
          
          {/* Notification type icon overlay */}
          <View style={{
            position: 'absolute',
            bottom: -2,
            right: -2,
            width: 20,
            height: 20,
            borderRadius: 10,
            backgroundColor: colors.background,
            justifyContent: 'center',
            alignItems: 'center',
            borderWidth: 2,
            borderColor: colors.background,
          }}>
            <Ionicons name={iconName} size={10} color={iconColor} />
          </View>
        </View>
      </View>

      {/* Notification Content */}
      <View style={{ flex: 1, marginRight: 8 }}>
        <RNText style={{ 
          fontSize: 14, 
          lineHeight: 20, 
          color: colors.text,
          fontWeight: notification.is_read ? '400' : '500',
        }}>
          {notification.message}
        </RNText>
        
        <RNText style={{ 
          fontSize: 12, 
          color: colors.textSecondary, 
          marginTop: 4,
        }}>
          {timestamp}
        </RNText>
      </View>

      {/* Unread indicator */}
      {!notification.is_read && (
        <View style={{
          width: 8,
          height: 8,
          borderRadius: 4,
          backgroundColor: colors.accentPrimary,
          marginTop: 6,
        }} />
      )}
    </Pressable>
  );
};
