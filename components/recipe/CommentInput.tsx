import React, { useState, useMemo } from 'react';
import { View, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, Avatar } from '@components/base';
import { useTheme } from '@contexts';
import { MentionAutocomplete } from './MentionAutocomplete';

export interface CommentInputProps {
  /** User avatar URL */
  userAvatarUrl?: string | null;
  /** User display name for fallback text */
  userDisplayName?: string | null;
  /** Handler for submitting a comment */
  onSubmit: (text: string) => Promise<void>;
  /** Parent comment ID for replies */
  parentCommentId?: string;
  /** Parent comment username (for display purposes) */
  parentUsername?: string;
  /** Placeholder text */
  placeholder?: string;
  /** Maximum character limit */
  maxLength?: number;
  /** Callback when reply mode is cancelled */
  onCancelReply?: () => void;
}

export const CommentInput = ({
  userAvatarUrl,
  userDisplayName,
  onSubmit,
  parentCommentId,
  parentUsername,
  placeholder = 'Add a comment...',
  maxLength = 500,
  onCancelReply,
}: CommentInputProps) => {
  const { colors } = useTheme();
  const [commentText, setCommentText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showMentionAutocomplete, setShowMentionAutocomplete] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');

  // Extract mention query from text
  const getMentionQuery = (text: string): string => {
    const atIndex = text.lastIndexOf('@');
    if (atIndex === -1) return '';

    const afterAt = text.substring(atIndex + 1);
    // If there's a space or special character after @, don't show autocomplete
    if (/[\s@]/.test(afterAt)) return '';

    return afterAt;
  };

  const currentMentionQuery = useMemo(() => {
    return getMentionQuery(commentText);
  }, [commentText]);

  const handleMentionSelect = (username: string) => {
    // Find the last @ and replace everything after it with the selected username
    const atIndex = commentText.lastIndexOf('@');
    if (atIndex === -1) return;

    const beforeMention = commentText.substring(0, atIndex);
    const newText = `${beforeMention}@${username} `;
    setCommentText(newText);
    setShowMentionAutocomplete(false);
  };

  const handleChangeText = (text: string) => {
    setCommentText(text);

    // Check if we should show mention autocomplete
    const query = getMentionQuery(text);
    if (query !== undefined) {
      setMentionQuery(query);
      setShowMentionAutocomplete(query.length > 0);
    } else {
      setShowMentionAutocomplete(false);
    }
  };

  const handleSubmit = async () => {
    if (!commentText.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await onSubmit(commentText.trim());
      setCommentText(''); // Clear input after successful submission
      setShowMentionAutocomplete(false);
    } catch (error) {
      console.error('Error submitting comment:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const remainingChars = maxLength - commentText.length;
  const isOverLimit = remainingChars < 0;
  const showCounter = commentText.length > maxLength * 0.8;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
    >
      {/* Reply to indicator */}
      {parentCommentId && parentUsername && (
        <View style={[styles.replyIndicator, { backgroundColor: colors.surfaceAlt, borderBottomColor: colors.border }]}>
          <Text size="xs" style={{ color: colors.textSecondary }}>
            Replying to <Text weight="semibold">@{parentUsername}</Text>
          </Text>
          {onCancelReply && (
            <TouchableOpacity
              onPress={onCancelReply}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close" size={16} color={colors.textTertiary} />
            </TouchableOpacity>
          )}
        </View>
      )}

      <View style={[styles.container, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
        {/* Avatar */}
        <Avatar
          uri={userAvatarUrl}
          fallbackText={userDisplayName || '?'}
          size="sm"
        />

        {/* Input container */}
        <View style={styles.inputContainer}>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.background,
                color: colors.text,
                borderColor: isOverLimit ? colors.error : colors.border,
              },
            ]}
            value={commentText}
            onChangeText={handleChangeText}
            placeholder={placeholder}
            placeholderTextColor={colors.textTertiary}
            multiline
            maxLength={maxLength + 50} // Allow typing a bit over to show error
            editable={!isSubmitting}
          />

          {/* Mention autocomplete dropdown */}
          {showMentionAutocomplete && (
            <MentionAutocomplete
              query={currentMentionQuery}
              visible={showMentionAutocomplete}
              onSelect={handleMentionSelect}
              style={styles.mentionDropdown}
            />
          )}

          {/* Character counter */}
          {showCounter && (
            <Text
              size="xs"
              style={{
                color: isOverLimit ? colors.error : colors.textSecondary,
                marginTop: 4,
              }}
            >
              {remainingChars} characters remaining
            </Text>
          )}
        </View>

        {/* Submit button */}
        <TouchableOpacity
          onPress={handleSubmit}
          disabled={!commentText.trim() || isSubmitting || isOverLimit}
          style={[
            styles.submitButton,
            {
              backgroundColor:
                !commentText.trim() || isSubmitting || isOverLimit
                  ? colors.surfaceAlt
                  : colors.accentPrimary,
            },
          ]}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color={colors.background} />
          ) : (
            <Ionicons
              name="send"
              size={20}
              color={!commentText.trim() || isOverLimit ? colors.textTertiary : colors.background}
            />
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  replyIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 16,
    borderTopWidth: 1,
    gap: 12,
  },
  inputContainer: {
    flex: 1,
  },
  input: {
    minHeight: 40,
    maxHeight: 100,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
  },
  mentionDropdown: {
    marginTop: 4,
    maxHeight: 150,
  },
  submitButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
