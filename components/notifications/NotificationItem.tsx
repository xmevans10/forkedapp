import React from 'react';
import { View, Pressable, Text as RNText } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '@contexts';
import { useNotificationStore } from '@stores/notificationStore';
import { Avatar, Text } from '@components/base';
import type { Notification } from '@services/notifications';

export interface NotificationItemProps {
  notification: Notification;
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
        if (notification.actor_username) {
          router.push(`/user/${notification.actor_username}`);
        }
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

  const handleAvatarPress = () => {
    if (notification.actor_username) {
      router.push(`/user/${notification.actor_username}`);
    }
  };

  const iconName = getNotificationIcon(notification.type);
  const iconColor = getNotificationColor(notification.type);
  const timestamp = formatTimestamp(notification.created_at);
  const actorName = notification.actor_display_name || notification.actor_username || 'Someone';
  const recipeTitle = notification.recipe_title;

  // Split message into parts for rich text formatting
  const getMessageParts = () => {
    if (notification.type === 'follow') {
      return { prefix: '', actor: actorName, suffix: ' started following you' };
    } else if (notification.type === 'like') {
      return recipeTitle
        ? { prefix: '', actor: actorName, middle: ' liked your recipe ', recipe: recipeTitle }
        : { prefix: '', actor: actorName, suffix: ' liked your recipe' };
    } else if (notification.type === 'remix') {
      return recipeTitle
        ? { prefix: '', actor: actorName, middle: ' remixed your recipe ', recipe: recipeTitle }
        : { prefix: '', actor: actorName, suffix: ' remixed your recipe' };
    } else if (notification.type === 'comment') {
      return recipeTitle
        ? { prefix: '', actor: actorName, middle: ' commented on ', recipe: recipeTitle }
        : { prefix: '', actor: actorName, suffix: ' commented on your recipe' };
    }
    return { prefix: message };
  };

  const messageParts = getMessageParts();

  return (
    <Pressable
      onPress={handlePress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'flex-start',
        paddingHorizontal: 16,
        paddingVertical: 12,
        backgroundColor: notification.is_read ? colors.background : colors.backgroundSecondary,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      {/* Actor Avatar with Type Badge */}
      <Pressable
        onPress={handleAvatarPress}
        style={{ marginRight: 12, position: 'relative' }}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <Avatar
          uri={notification.actor_avatar_url}
          fallbackText={actorName[0]?.toUpperCase() || '?'}
          size="md"
        />
        {/* Notification type icon overlay badge */}
        <View
          style={{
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
          }}
        >
          <Ionicons name={iconName as any} size={10} color={iconColor} />
        </View>
      </Pressable>

      {/* Notification Content */}
      <View style={{ flex: 1, marginRight: 8 }}>
        <RNText
          style={{
            fontSize: 14,
            lineHeight: 20,
            color: colors.text,
            fontWeight: notification.is_read ? '400' : '600',
          }}
        >
          {messageParts.prefix}
          <RNText style={{ fontWeight: '700' }}>{messageParts.actor}</RNText>
          {messageParts.middle}
          {messageParts.recipe && (
            <RNText style={{ fontWeight: '700' }}>{messageParts.recipe}</RNText>
          )}
          {messageParts.suffix}
        </RNText>

        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
          <Text size="xs" style={{ color: colors.textSecondary }}>
            {timestamp}
          </Text>
        </View>
      </View>

      {/* Unread indicator - subtle dot */}
      {!notification.is_read && (
        <View
          style={{
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: colors.accentPrimary,
            marginTop: 6,
          }}
        />
      )}
    </Pressable>
  );
};
