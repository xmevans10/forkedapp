import React, { useState } from 'react';
import { View, Modal, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { CommentList } from './CommentList';
import { CommentInput } from './CommentInput';
import type { CommentWithAuthor } from '@types';

interface CommentsModalProps {
  visible: boolean;
  onClose: () => void;
  comments: CommentWithAuthor[];
  isLoading: boolean;
  currentUserId?: string;
  userAvatarUrl?: string | null;
  userDisplayName?: string | null;
  onDelete: (commentId: string) => Promise<void>;
  onCreate: (text: string, parentCommentId?: string) => Promise<void>;
}

export const CommentsModal: React.FC<CommentsModalProps> = ({
  visible,
  onClose,
  comments,
  isLoading,
  currentUserId,
  userAvatarUrl,
  userDisplayName,
  onDelete,
  onCreate,
}) => {
  const { colors } = useTheme();
  const [replyingTo, setReplyingTo] = useState<{
    commentId: string;
    username: string;
  } | null>(null);

  const handleReply = (commentId: string, username: string) => {
    setReplyingTo({ commentId, username });
  };

  const handleCancelReply = () => {
    setReplyingTo(null);
  };

  const handleCreateComment = async (text: string) => {
    await onCreate(text, replyingTo?.commentId);
    setReplyingTo(null);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text size="lg" weight="semibold" style={{ color: colors.text, flex: 1, textAlign: 'center' }}>
            Comments
          </Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Comments List */}
        <KeyboardAvoidingView
          style={styles.keyboardView}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        >
          <View style={styles.commentsContainer}>
            <CommentList
              comments={comments}
              currentUserId={currentUserId}
              onDelete={onDelete}
              onReply={handleReply}
              isLoading={isLoading}
              onMentionPress={onClose}
            />
          </View>

          {/* Comment Input */}
          {currentUserId && (
            <View style={[styles.inputContainer, { borderTopColor: colors.border }]}>
              <CommentInput
                userAvatarUrl={userAvatarUrl}
                userDisplayName={userDisplayName}
                onSubmit={handleCreateComment}
                parentCommentId={replyingTo?.commentId}
                parentUsername={replyingTo?.username}
                onCancelReply={handleCancelReply}
              />
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  closeButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  keyboardView: {
    flex: 1,
  },
  commentsContainer: {
    flex: 1,
  },
  inputContainer: {
    borderTopWidth: 1,
  },
});
