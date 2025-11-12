import React from 'react';
import { View, Modal, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { CommentList, CommentInput } from '@components/recipe';
import type { CommentWithAuthor } from '@types/database';

interface CommentsModalProps {
  visible: boolean;
  onClose: () => void;
  comments: CommentWithAuthor[];
  isLoading: boolean;
  currentUserId?: string;
  userAvatarUrl?: string | null;
  onDelete: (commentId: string) => Promise<void>;
  onCreate: (text: string) => Promise<void>;
  onRefresh: () => void;
}

export const CommentsModal: React.FC<CommentsModalProps> = ({
  visible,
  onClose,
  comments,
  isLoading,
  currentUserId,
  userAvatarUrl,
  onDelete,
  onCreate,
  onRefresh,
}) => {
  const { colors } = useTheme();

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
              isLoading={isLoading}
              onRefresh={onRefresh}
            />
          </View>

          {/* Comment Input */}
          {currentUserId && (
            <View style={[styles.inputContainer, { borderTopColor: colors.border }]}>
              <CommentInput
                userAvatarUrl={userAvatarUrl}
                onSubmit={onCreate}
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

