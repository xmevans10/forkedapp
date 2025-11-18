/**
 * Comments Service - Recipe Comments
 * Handles all comment CRUD operations including threading, likes, and mentions
 */

import { supabase } from './supabase';
import type { Comment, CommentInsert, CommentWithAuthor, CommentLike, CommentMention } from '@types/database';
import { createNotification } from './notifications';

/**
 * Parse mentions from comment text and extract usernames
 * Returns array of usernames mentioned (e.g., ["john", "jane"] from "@john and @jane")
 */
export function parseMentions(text: string): string[] {
  const mentionRegex = /@(\w+)/g;
  const mentions = new Set<string>();
  let match;

  while ((match = mentionRegex.exec(text)) !== null) {
    mentions.add(match[1].toLowerCase());
  }

  return Array.from(mentions);
}

/**
 * Helper function to build comment tree from flat comment data
 */
function buildCommentTree(flatComments: any[]): CommentWithAuthor[] {
  const commentMap = new Map<string, CommentWithAuthor>();
  const rootComments: CommentWithAuthor[] = [];

  // First pass: create all comment objects
  flatComments.forEach(comment => {
    commentMap.set(comment.id, {
      ...comment,
      replies: [],
    });
  });

  // Second pass: build the tree structure
  flatComments.forEach(comment => {
    const commentWithReplies = commentMap.get(comment.id)!;

    if (comment.parent_comment_id) {
      // This is a reply - add it to its parent's replies
      const parent = commentMap.get(comment.parent_comment_id);
      if (parent) {
        parent.replies!.push(commentWithReplies);
      }
    } else {
      // This is a root comment
      rootComments.push(commentWithReplies);
    }
  });

  // Sort replies by creation time (ascending, so oldest first)
  rootComments.forEach(comment => {
    if (comment.replies) {
      comment.replies.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    }
  });

  // Sort root comments by creation time (descending, so newest first)
  return rootComments.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

/**
 * Get comments for a recipe with author information and replies (optimized single query)
 */
export async function getRecipeComments(
  recipeId: string,
  limit: number = 50,
  offset: number = 0
): Promise<{ data: CommentWithAuthor[] | null; error: any }> {
  try {
    const { data, error } = await supabase.rpc('get_recipe_comments_tree', {
      p_recipe_id: recipeId,
      p_limit: limit,
      p_offset: offset,
    });

    if (error) {
      console.error('Error fetching comments:', error);
      return { data: null, error };
    }

    // Build the comment tree from flat data
    const commentTree = buildCommentTree(data || []);

    return { data: commentTree, error: null };
  } catch (error) {
    console.error('getRecipeComments failed:', error);
    return { data: null, error };
  }
}

/**
 * Get replies for a specific comment
 */
export async function getCommentReplies(
  commentId: string,
  limit: number = 10,
  offset: number = 0
): Promise<{ data: CommentWithAuthor[] | null; error: any }> {
  try {
    const { data, error } = await supabase.rpc('get_comment_replies', {
      p_comment_id: commentId,
      p_limit: limit,
      p_offset: offset,
    });

    if (error) {
      console.error('Error fetching comment replies:', error);
      return { data: null, error };
    }

    return { data: data || [], error: null };
  } catch (error) {
    console.error('getCommentReplies failed:', error);
    return { data: null, error };
  }
}

/**
 * Create a new comment on a recipe
 */
export async function createComment(
  recipeId: string,
  commentText: string,
  parentCommentId?: string
): Promise<{ data: Comment | null; error: any }> {
  try {
    // Get authenticated user from session
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      console.error('Error getting authenticated user:', authError);
      return { data: null, error: { message: 'User not authenticated' } };
    }

    const userId = user.id;

    // Validate comment text
    if (!commentText.trim() || commentText.length > 500) {
      return {
        data: null,
        error: { message: 'Comment must be between 1 and 500 characters' },
      };
    }

    // Parse mentions from comment text
    const mentions = parseMentions(commentText);

    const { data, error } = await supabase
      .from('comments')
      .insert([
        {
          recipe_id: recipeId,
          user_id: userId,
          comment_text: commentText.trim(),
          ...(parentCommentId && { parent_comment_id: parentCommentId }),
        },
      ])
      .select()
      .single();

    if (error) {
      console.error('Error creating comment:', error);
      return { data: null, error };
    }

    // Handle mentions - create mention records and send notifications
    if (mentions.length > 0) {
      await createMentions(data.id, mentions, userId);
    }

    // For top-level comments, notify recipe owner
    if (!parentCommentId) {
      const { data: recipe } = await supabase
        .from('recipes')
        .select('user_id')
        .eq('id', recipeId)
        .single();

      // Create notification if commenting on someone else's recipe
      if (recipe?.user_id && recipe.user_id !== userId) {
        await createNotification({
          user_id: recipe.user_id,
          type: 'comment',
          actor_id: userId,
          recipe_id: recipeId,
          comment_id: data.id
        });
      }
    } else {
      // For replies, notify the parent comment author
      const { data: parentComment } = await supabase
        .from('comments')
        .select('user_id')
        .eq('id', parentCommentId)
        .single();

      if (parentComment?.user_id && parentComment.user_id !== userId) {
        await createNotification({
          user_id: parentComment.user_id,
          type: 'comment',
          actor_id: userId,
          recipe_id: recipeId,
          comment_id: data.id
        });
      }
    }

    return { data, error: null };
  } catch (error) {
    console.error('createComment failed:', error);
    return { data: null, error };
  }
}

/**
 * Create mention records and send notifications
 */
async function createMentions(
  commentId: string,
  mentionedUsernames: string[],
  mentionerUserId: string
): Promise<void> {
  try {
    // Find users by username
    const { data: users, error: searchError } = await supabase
      .from('users')
      .select('id')
      .in('username', mentionedUsernames);

    if (searchError || !users) {
      console.error('Error searching for mentioned users:', searchError);
      return;
    }

    // Get comment details for notification
    const { data: comment } = await supabase
      .from('comments')
      .select('recipe_id')
      .eq('id', commentId)
      .single();

    // Create mention records
    for (const user of users) {
      const { error: insertError } = await supabase
        .from('comment_mentions')
        .insert([
          {
            comment_id: commentId,
            mentioned_user_id: user.id,
          },
        ]);

      if (!insertError && user.id !== mentionerUserId) {
        // Send notification for mention
        await createNotification({
          user_id: user.id,
          type: 'comment',
          actor_id: mentionerUserId,
          recipe_id: comment?.recipe_id,
          comment_id: commentId
        });
      }
    }
  } catch (error) {
    console.error('Error creating mentions:', error);
  }
}

/**
 * Delete a comment (only by the comment author)
 */
export async function deleteComment(
  commentId: string,
  userId: string
): Promise<{ success: boolean; error: any }> {
  try {
    const { error } = await supabase
      .from('comments')
      .delete()
      .eq('id', commentId)
      .eq('user_id', userId); // RLS will also enforce this

    if (error) {
      console.error('Error deleting comment:', error);
      return { success: false, error };
    }

    return { success: true, error: null };
  } catch (error) {
    console.error('deleteComment failed:', error);
    return { success: false, error };
  }
}

/**
 * Like a comment
 */
export async function likeComment(
  commentId: string,
  userId: string
): Promise<{ success: boolean; error: any }> {
  try {
    const { error } = await supabase
      .from('comment_likes')
      .insert([
        {
          comment_id: commentId,
          user_id: userId,
        },
      ]);

    if (error) {
      console.error('Error liking comment:', error);
      return { success: false, error };
    }

    return { success: true, error: null };
  } catch (error) {
    console.error('likeComment failed:', error);
    return { success: false, error };
  }
}

/**
 * Unlike a comment
 */
export async function unlikeComment(
  commentId: string,
  userId: string
): Promise<{ success: boolean; error: any }> {
  try {
    const { error } = await supabase
      .from('comment_likes')
      .delete()
      .eq('comment_id', commentId)
      .eq('user_id', userId);

    if (error) {
      console.error('Error unliking comment:', error);
      return { success: false, error };
    }

    return { success: true, error: null };
  } catch (error) {
    console.error('unlikeComment failed:', error);
    return { success: false, error };
  }
}

/**
 * Get comment like count
 */
export async function getCommentLikesCount(
  commentId: string
): Promise<{ count: number | null; error: any }> {
  try {
    const { count, error } = await supabase
      .from('comment_likes')
      .select('*', { count: 'exact', head: true })
      .eq('comment_id', commentId);

    if (error) {
      console.error('Error getting comment likes count:', error);
      return { count: null, error };
    }

    return { count: count || 0, error: null };
  } catch (error) {
    console.error('getCommentLikesCount failed:', error);
    return { count: null, error };
  }
}

/**
 * Check if user liked a comment
 */
export async function checkUserLikedComment(
  commentId: string,
  userId: string
): Promise<{ isLiked: boolean; error: any }> {
  try {
    const { data, error } = await supabase
      .from('comment_likes')
      .select('id')
      .eq('comment_id', commentId)
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      console.error('Error checking if user liked comment:', error);
      return { isLiked: false, error };
    }

    return { isLiked: !!data, error: null };
  } catch (error) {
    console.error('checkUserLikedComment failed:', error);
    return { isLiked: false, error };
  }
}

/**
 * Update a comment (only by the comment author)
 */
export async function updateComment(
  commentId: string,
  commentText: string
): Promise<{ success: boolean; error: any }> {
  try {
    // Get authenticated user from session
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      console.error('Error getting authenticated user:', authError);
      return { success: false, error: { message: 'User not authenticated' } };
    }

    const userId = user.id;

    // Validate comment text
    if (!commentText.trim() || commentText.length > 500) {
      return {
        success: false,
        error: { message: 'Comment must be between 1 and 500 characters' },
      };
    }

    const { error } = await supabase
      .from('comments')
      .update({
        comment_text: commentText.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', commentId)
      .eq('user_id', userId); // RLS will also enforce this

    if (error) {
      console.error('Error updating comment:', error);
      return { success: false, error };
    }

    return { success: true, error: null };
  } catch (error) {
    console.error('updateComment failed:', error);
    return { success: false, error };
  }
}
