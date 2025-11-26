import { View, TouchableOpacity, Pressable } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { Text, Avatar } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';

interface ProfileCommentCardProps {
  comment: {
    id?: string;
    recipe_id: string;
    comment_text: string;
    comment_created_at: string;
    title: string;
    image_url: string | null;
    author_username: string;
    author_display_name: string | null;
    author_avatar_url: string | null;
  };
  onPress?: () => void;
}

const formatTimestamp = (timestamp: string): string => {
  const now = new Date();
  const commentTime = new Date(timestamp);
  const diffInSeconds = Math.floor((now.getTime() - commentTime.getTime()) / 1000);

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
    return commentTime.toLocaleDateString();
  }
};

export function ProfileCommentCard({ comment, onPress }: ProfileCommentCardProps) {
  const { colors } = useTheme();

  const handlePress = () => {
    if (onPress) {
      onPress();
    } else {
      // Navigate to recipe detail page with comments open
      router.push({
        pathname: `/recipe/${comment.recipe_id}`,
        params: { openComments: 'true' },
      });
    }
  };

  const timestamp = formatTimestamp(comment.comment_created_at);
  const recipeTitle = comment.title || 'Untitled Recipe';
  const commentPreview = comment.comment_text.length > 100 
    ? comment.comment_text.substring(0, 100) + '...'
    : comment.comment_text;

  return (
    <Pressable
      onPress={handlePress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        paddingHorizontal: 20,
        paddingVertical: 16,
        backgroundColor: colors.background,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      {/* Recipe Image */}
      {comment.image_url && (
        <View style={{ marginRight: 12 }}>
          <Image
            source={{ uri: comment.image_url }}
            style={{
              width: 60,
              height: 60,
              borderRadius: 8,
            }}
            contentFit="cover"
          />
        </View>
      )}

      {/* Comment Content */}
      <View style={{ flex: 1 }}>
        {/* Recipe Title */}
        <Text 
          size="sm" 
          weight="semibold" 
          style={{ color: colors.text, marginBottom: 4 }}
          numberOfLines={1}
        >
          {recipeTitle}
        </Text>

        {/* Comment Text */}
        <Text 
          size="sm" 
          weight="regular" 
          style={{ color: colors.textSecondary, marginBottom: 6, lineHeight: 18 }}
          numberOfLines={2}
        >
          {commentPreview}
        </Text>

        {/* Timestamp */}
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="time-outline" size={12} color={colors.textSecondary} />
          <Text size="xs" style={{ color: colors.textSecondary, marginLeft: 4 }}>
            {timestamp}
          </Text>
        </View>
      </View>

      {/* Chevron */}
      <View style={{ justifyContent: 'center', marginLeft: 8 }}>
        <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
      </View>
    </Pressable>
  );
}
