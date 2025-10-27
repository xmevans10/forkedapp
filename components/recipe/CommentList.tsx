import React, { useState } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, EmptyState } from '@components/base';
import { useTheme } from '@contexts';
import type { CommentWithAuthor } from '@types/database';

export interface CommentListProps {
  /** List of comments */
  comments: CommentWithAuthor[];
  /** Current user ID to check if they can delete */
  currentUserId?: string;
  /** Handler for deleting a comment */
  onDelete: (commentId: string) => Promise<void>;
  /** Handler for loading more comments */
  onLoadMore?: () => void;
  /** Whether more comments are available */
  hasMore?: boolean;
  /** Whether initial load is happening */
  isLoading?: boolean;
  /** Whether more comments are being loaded */
  isLoadingMore?: boolean;
  /** Handler for refreshing comments */
  onRefresh?: () => void;
  /** Whether refresh is in progress */
  isRefreshing?: boolean;
}

export const CommentList = ({
  comments,
  currentUserId,
  onDelete,
  onLoadMore,
  hasMore = false,
  isLoading = false,
  isLoadingMore = false,
  onRefresh,
  isRefreshing = false,
}: CommentListProps) => {
  const { colors } = useTheme();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDelete = async (commentId: string) => {
    Alert.alert(
      'Delete Comment',
      'Are you sure you want to delete this comment? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeletingId(commentId);
            try {
              await onDelete(commentId);
            } catch (error) {
              console.error('Error deleting comment:', error);
              Alert.alert('Error', 'Failed to delete comment. Please try again.');
            } finally {
              setDeletingId(null);
            }
          },
        },
      ]
    );
  };

  const formatTimeAgo = (timestamp: string) => {
    try {
      const date = new Date(timestamp);
      const now = new Date();
      const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
      
      if (seconds < 60) return 'just now';
      const minutes = Math.floor(seconds / 60);
      if (minutes < 60) return `${minutes}m ago`;
      const hours = Math.floor(minutes / 60);
      if (hours < 24) return `${hours}h ago`;
      const days = Math.floor(hours / 24);
      if (days < 7) return `${days}d ago`;
      const weeks = Math.floor(days / 7);
      if (weeks < 4) return `${weeks}w ago`;
      const months = Math.floor(days / 30);
      if (months < 12) return `${months}mo ago`;
      const years = Math.floor(days / 365);
      return `${years}y ago`;
    } catch (error) {
      return 'just now';
    }
  };

  const renderComment = ({ item }: { item: CommentWithAuthor }) => {
    const isOwnComment = currentUserId === item.user_id;
    const isDeleting = deletingId === item.id;

    return (
      <View style={[styles.commentContainer, { borderBottomColor: colors.border }]}>
        {/* Avatar */}
        <View style={[styles.avatar, { backgroundColor: colors.surfaceAlt }]}>
          {item.author_avatar_url ? (
            <View style={styles.avatarImage}>
              <Ionicons name="person" size={20} color={colors.textSecondary} />
            </View>
          ) : (
            <Ionicons name="person-circle-outline" size={32} color={colors.textSecondary} />
          )}
        </View>

        {/* Comment content */}
        <View style={styles.contentContainer}>
          {/* Header with username and time */}
          <View style={styles.commentHeader}>
            <Text size="sm" weight="semibold" style={{ color: colors.text }}>
              {item.author_display_name || item.author_username}
            </Text>
            <Text size="xs" style={{ color: colors.textTertiary }}>
              {formatTimeAgo(item.created_at)}
            </Text>
          </View>

          {/* Comment text */}
          <Text size="sm" style={{ color: colors.text, marginTop: 4 }}>
            {item.comment_text}
          </Text>
        </View>

        {/* Delete button (only for own comments) */}
        {isOwnComment && (
          <TouchableOpacity
            onPress={() => handleDelete(item.id)}
            disabled={isDeleting}
            style={styles.deleteButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            {isDeleting ? (
              <ActivityIndicator size="small" color={colors.textSecondary} />
            ) : (
              <Ionicons name="trash-outline" size={18} color={colors.textSecondary} />
            )}
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const renderFooter = () => {
    if (!isLoadingMore) return null;

    return (
      <View style={styles.footerLoader}>
        <ActivityIndicator size="small" color={colors.accentPrimary} />
      </View>
    );
  };

  const renderEmpty = () => {
    if (isLoading) {
      return (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.accentPrimary} />
        </View>
      );
    }

    return (
      <EmptyState
        icon={Ionicons}
        title="No comments yet"
        description="Be the first to share your thoughts!"
      />
    );
  };

  if (isLoading && comments.length === 0) {
    return renderEmpty();
  }

  // If no comments, show empty state
  if (comments.length === 0) {
    return <View style={styles.emptyListContent}>{renderEmpty()}</View>;
  }

  return (
    <ScrollView 
      style={styles.scrollView}
      contentContainerStyle={styles.listContent}
      showsVerticalScrollIndicator={false}
    >
      {comments.map((comment) => (
        <React.Fragment key={comment.id}>
          {renderComment({ item: comment })}
        </React.Fragment>
      ))}
      {renderFooter()}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 16,
  },
  emptyListContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 32,
  },
  commentContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 16,
    borderBottomWidth: 1,
    gap: 12,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentContainer: {
    flex: 1,
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  deleteButton: {
    padding: 4,
  },
  footerLoader: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 32,
  },
});

