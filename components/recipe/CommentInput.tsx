import React, { useState } from 'react';
import { View, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@components/base';
import { useTheme } from '@contexts';

export interface CommentInputProps {
  /** User avatar URL */
  userAvatarUrl?: string | null;
  /** Handler for submitting a comment */
  onSubmit: (text: string) => Promise<void>;
  /** Placeholder text */
  placeholder?: string;
  /** Maximum character limit */
  maxLength?: number;
}

export const CommentInput = ({
  userAvatarUrl,
  onSubmit,
  placeholder = 'Add a comment...',
  maxLength = 500,
}: CommentInputProps) => {
  const { colors } = useTheme();
  const [commentText, setCommentText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!commentText.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await onSubmit(commentText.trim());
      setCommentText(''); // Clear input after successful submission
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
    <View style={[styles.container, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
      {/* Avatar */}
      <View style={[styles.avatar, { backgroundColor: colors.surfaceAlt }]}>
        {userAvatarUrl ? (
          <View style={styles.avatarImage}>
            <Ionicons name="person" size={20} color={colors.textSecondary} />
          </View>
        ) : (
          <Ionicons name="person-circle-outline" size={32} color={colors.textSecondary} />
        )}
      </View>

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
          onChangeText={setCommentText}
          placeholder={placeholder}
          placeholderTextColor={colors.textTertiary}
          multiline
          maxLength={maxLength + 50} // Allow typing a bit over to show error
          editable={!isSubmitting}
        />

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
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 16,
    borderTopWidth: 1,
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
  submitButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

