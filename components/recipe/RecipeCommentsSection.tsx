import React from 'react';
import { View, StyleSheet } from 'react-native';
import { CommentList } from './CommentList';
import { CommentInput } from './CommentInput';
import type { CommentWithAuthor } from '@types';

interface RecipeCommentsSectionProps {
  recipeId?: string;
  comments: CommentWithAuthor[];
  isLoading: boolean;
  currentUserId?: string;
  userAvatarUrl?: string | null;
  onCreate: (text: string) => Promise<void>;
  onDelete: (commentId: string) => Promise<void>;
  onRefresh: () => void;
}

export function RecipeCommentsSection({
  recipeId,
  comments,
  isLoading,
  currentUserId,
  userAvatarUrl,
  onCreate,
  onDelete,
  onRefresh,
}: RecipeCommentsSectionProps) {
  if (!recipeId) {
    return null;
  }

  return (
    <View style={styles.container}>
      <CommentList
        comments={comments}
        currentUserId={currentUserId}
        onDelete={onDelete}
        isLoading={isLoading}
        onRefresh={onRefresh}
      />
      {currentUserId && (
        <View style={{ marginTop: 16 }}>
          <CommentInput
            userAvatarUrl={userAvatarUrl}
            onSubmit={onCreate}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 24,
    paddingTop: 16,
  },
});





