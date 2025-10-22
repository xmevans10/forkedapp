/**
 * Comments Service - Recipe Comments
 * Handles all comment CRUD operations
 */

import { supabase } from './supabase';
import type { Comment, CommentInsert, CommentWithAuthor } from '@types/database';
import { createNotification } from './notifications';

/**
 * Get comments for a recipe with author information
 */
export async function getRecipeComments(
  recipeId: string,
  limit: number = 20,
  offset: number = 0
): Promise<{ data: CommentWithAuthor[] | null; error: any }> {
  try {
    const { data, error } = await supabase.rpc('get_recipe_comments', {
      p_recipe_id: recipeId,
      p_limit: limit,
      p_offset: offset,
    });

    if (error) {
      console.error('Error fetching comments:', error);
      return { data: null, error };
    }

    return { data: data || [], error: null };
  } catch (error) {
    console.error('getRecipeComments failed:', error);
    return { data: null, error };
  }
}

/**
 * Get comment count for a recipe
 */
export async function getRecipeCommentCount(recipeId: string): Promise<number> {
  try {
    const { data, error } = await supabase.rpc('get_recipe_comment_count', {
      p_recipe_id: recipeId,
    });

    if (error) {
      console.error('Error getting comment count:', error);
      return 0;
    }

    return data || 0;
  } catch (error) {
    console.error('getRecipeCommentCount failed:', error);
    return 0;
  }
}

/**
 * Create a new comment on a recipe
 */
export async function createComment(
  recipeId: string,
  userId: string,
  commentText: string
): Promise<{ data: Comment | null; error: any }> {
  try {
    // Validate comment text
    if (!commentText.trim() || commentText.length > 500) {
      return {
        data: null,
        error: { message: 'Comment must be between 1 and 500 characters' },
      };
    }

    const { data, error } = await supabase
      .from('comments')
      .insert([
        {
          recipe_id: recipeId,
          user_id: userId,
          comment_text: commentText.trim(),
        },
      ])
      .select()
      .single();

    if (error) {
      console.error('Error creating comment:', error);
      return { data: null, error };
    }

    // Fetch recipe owner to create notification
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

    return { data, error: null };
  } catch (error) {
    console.error('createComment failed:', error);
    return { data: null, error };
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
 * Check if a user can delete a comment (is the author)
 */
export async function canDeleteComment(
  commentId: string,
  userId: string
): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from('comments')
      .select('user_id')
      .eq('id', commentId)
      .single();

    if (error || !data) {
      return false;
    }

    return data.user_id === userId;
  } catch (error) {
    console.error('canDeleteComment failed:', error);
    return false;
  }
}

