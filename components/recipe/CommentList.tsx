import React, { useState, useCallback } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Text, EmptyState, Avatar } from '@components/base';
import { useTheme } from '@contexts';
import type { CommentWithAuthor } from '@types/database';
import { likeComment, unlikeComment } from '@services/comments';

export interface CommentListProps {
  /** List of comments */
  comments: CommentWithAuthor[];
  /** Current user ID to check if they can delete */
  currentUserId?: string;
  /** Handler for deleting a comment */
  onDelete: (commentId: string) => Promise<void>;
  /** Handler for creating a reply */
  onReply?: (parentCommentId: string) => void;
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
  /** Callback when mention is pressed (e.g., to close modal) */
  onMentionPress?: () => void;
}

export const CommentList = ({
  comments,
  currentUserId,
  onDelete,
  onReply,
  onLoadMore,
  hasMore = false,
  isLoading = false,
  isLoadingMore = false,
  onRefresh,
  isRefreshing = false,
  onMentionPress,
}: CommentListProps) => {
  const { colors } = useTheme();
  const router = useRouter();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [likedComments, setLikedComments] = useState<Set<string>>(new Set());
  const [likeStates, setLikeStates] = useState<Record<string, boolean>>({});
  const [expandedReplies, setExpandedReplies] = useState<Set<string>>(new Set());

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

  const handleLikeComment = useCallback(
    async (commentId: string) => {
      if (!currentUserId) {
        Alert.alert('hey there!', 'please log in to like comments');
        return;
      }

      const isLiked = likeStates[commentId] || false;

      // Optimistic update
      setLikeStates((prev) => ({ ...prev, [commentId]: !isLiked }));

      try {
        if (isLiked) {
          await unlikeComment(commentId, currentUserId);
        } else {
          await likeComment(commentId, currentUserId);
        }
      } catch (error) {
        // Revert on error
        setLikeStates((prev) => ({ ...prev, [commentId]: isLiked }));
        console.error('Error liking comment:', error);
        Alert.alert('oops!', 'couldn\'t update that like. try again?');
      }
    },
    [currentUserId, likeStates]
  );

  const toggleReplies = (commentId: string) => {
    setExpandedReplies((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(commentId)) {
        newSet.delete(commentId);
      } else {
        newSet.add(commentId);
      }
      return newSet;
    });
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

  const handleMentionPress = useCallback((username: string) => {
    try {
      // Close modal if callback provided (e.g., when in CommentsModal)
      if (onMentionPress) {
        onMentionPress();
      }
      
      // Remove @ symbol if present
      const cleanUsername = username.startsWith('@') ? username.slice(1) : username;
      if (cleanUsername) {
        router.push(`/user/${cleanUsername}`);
      }
    } catch (error) {
      console.error('Error navigating to user profile:', error);
    }
  }, [router, onMentionPress]);

  const renderCommentText = (text: string) => {
    // Simple mention highlighting - look for @username pattern
    const parts = text.split(/(@\w+)/);
    return (
      <Text size="sm" style={{ color: colors.text, marginTop: 4 }}>
        {parts.map((part, index) => {
          const isMention = part.startsWith('@');
          if (isMention) {
            return (
              <Text
                key={index}
                onPress={() => handleMentionPress(part)}
                style={{
                  color: colors.accentPrimary,
                  fontWeight: '600',
                }}
              >
                {part}
              </Text>
            );
          }
          return (
            <Text
              key={index}
              style={{
                color: colors.text,
                fontWeight: '400',
              }}
            >
              {part}
            </Text>
          );
        })}
      </Text>
    );
  };

  const renderCommentActions = (comment: CommentWithAuthor) => {
    const isOwnComment = currentUserId === comment.user_id;
    const isDeleting = deletingId === comment.id;
    const isLiked = likeStates[comment.id] || false;
    const likesCount = (comment.likes_count || 0) + (likeStates[comment.id] ? (likeStates[comment.id] && !comment.is_liked ? 1 : -1) : 0);

    return (
      <View style={styles.actionsContainer}>
        <TouchableOpacity
          onPress={() => handleLikeComment(comment.id)}
          style={styles.actionButton}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons
            name={isLiked ? 'heart' : 'heart-outline'}
            size={16}
            color={isLiked ? '#FF6B6B' : colors.textTertiary}
          />
          {(comment.likes_count ?? 0) > 0 && (
            <Text size="xs" style={{ color: colors.textTertiary, marginLeft: 4 }}>
              {likesCount > 0 ? likesCount : ''}
            </Text>
          )}
        </TouchableOpacity>

        {onReply && (
          <TouchableOpacity
            onPress={() => onReply(comment.id)}
            style={styles.actionButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="chatbubble-outline" size={16} color={colors.textTertiary} />
            <Text size="xs" style={{ color: colors.textTertiary, marginLeft: 4 }}>
              Reply
            </Text>
          </TouchableOpacity>
        )}

        {isOwnComment && (
          <TouchableOpacity
            onPress={() => handleDelete(comment.id)}
            disabled={isDeleting}
            style={styles.actionButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            {isDeleting ? (
              <ActivityIndicator size="small" color={colors.textSecondary} />
            ) : (
              <Ionicons name="trash-outline" size={16} color={colors.textSecondary} />
            )}
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const renderComment = (comment: CommentWithAuthor, isReply: boolean = false) => {
    const hasReplies = (comment.replies?.length ?? 0) > 0;
    const isExpanded = expandedReplies.has(comment.id);

    return (
      <View key={comment.id}>
        <View
          style={[
            styles.commentContainer,
            { borderBottomColor: colors.border },
            isReply && { marginLeft: 44, paddingLeft: 0 },
          ]}
        >
          {/* Avatar - now using Avatar component */}
          <Avatar
            uri={comment.author_avatar_url}
            fallbackText={comment.author_display_name || comment.author_username}
            size="sm"
          />

          {/* Comment content */}
          <View style={styles.contentContainer}>
            {/* Header with username and time */}
            <View style={styles.commentHeader}>
              <Text size="sm" weight="semibold" style={{ color: colors.text }}>
                {comment.author_display_name || comment.author_username}
              </Text>
              <Text size="xs" style={{ color: colors.textTertiary }}>
                {formatTimeAgo(comment.created_at)}
              </Text>
            </View>

            {/* Comment text with mention highlighting */}
            {renderCommentText(comment.comment_text)}

            {/* Actions (like, reply, delete) */}
            {renderCommentActions(comment)}
          </View>
        </View>

        {/* Replies section */}
        {hasReplies && (
          <TouchableOpacity
            onPress={() => toggleReplies(comment.id)}
            style={[styles.viewRepliesButton, { marginLeft: 44 }]}
          >
            <Ionicons
              name={isExpanded ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={colors.accentPrimary}
            />
            <Text size="xs" style={{ color: colors.accentPrimary, marginLeft: 4 }}>
              {isExpanded ? 'Hide' : `View ${comment.replies?.length ?? 0}`} {comment.replies?.length === 1 ? 'reply' : 'replies'}
            </Text>
          </TouchableOpacity>
        )}

        {/* Render replies if expanded */}
        {isExpanded && comment.replies && (
          <View>
            {comment.replies.map((reply) => renderComment(reply, true))}
          </View>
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
      {comments.map((comment) => renderComment(comment))}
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
  contentContainer: {
    flex: 1,
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  actionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 8,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  viewRepliesButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    gap: 4,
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
