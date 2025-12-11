/**
 * Review Service - Recipe Reviews and Ratings
 * Handles all review CRUD operations for recipe feedback
 */

import { supabase } from './supabase';
import type { Review, ReviewInsert, ReviewWithAuthor, ReviewSummary } from '../types/database';
import { isValidUUID } from '@utils/index';

/**
 * Create a new review for a recipe
 * Users can only have one review per recipe
 */
export async function createReview(
  review: Omit<ReviewInsert, 'user_id'>
): Promise<{ data: Review | null; error: any }> {
  try {
    // Get authenticated user from session
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      console.error('Error getting authenticated user:', authError);
      return { data: null, error: { message: 'User not authenticated' } };
    }

    const userId = user.id;

    // Validate review data
    if (review.rating < 0 || review.rating > 5) {
      return {
        data: null,
        error: { message: 'Rating must be between 0 and 5' },
      };
    }

    if (!['easy', 'medium', 'hard'].includes(review.difficulty)) {
      return {
        data: null,
        error: { message: 'Difficulty must be easy, medium, or hard' },
      };
    }

    if (!review.comment_text.trim() || review.comment_text.length > 3000) {
      return {
        data: null,
        error: { message: 'Review comment must be between 1 and 3000 characters' },
      };
    }

    // Check if user already reviewed this recipe
    const { data: existingReview, error: checkError } = await supabase
      .from('reviews')
      .select('id')
      .eq('recipe_id', review.recipe_id)
      .eq('user_id', userId)
      .maybeSingle();

    if (checkError) {
      console.error('Error checking existing review:', checkError);
      return { data: null, error: checkError };
    }

    if (existingReview) {
      // Update existing review
      const { data, error } = await supabase
        .from('reviews')
        .update({
          rating: review.rating,
          difficulty: review.difficulty,
          comment_text: review.comment_text.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', existingReview.id)
        .eq('user_id', userId)
        .select()
        .single();

      if (error) {
        console.error('Error updating review:', error);
        return { data: null, error };
      }

      return { data, error: null };
    } else {
      // Create new review
      const { data, error } = await supabase
        .from('reviews')
        .insert([
          {
            recipe_id: review.recipe_id,
            user_id: userId,
            rating: review.rating,
            difficulty: review.difficulty,
            comment_text: review.comment_text.trim(),
          },
        ])
        .select()
        .single();

      if (error) {
        console.error('Error creating review:', error);
        return { data: null, error };
      }

      return { data, error: null };
    }
  } catch (error) {
    console.error('createReview failed:', error);
    return { data: null, error };
  }
}

/**
 * Get reviews for a recipe with author information
 */
export async function getRecipeReviews(
  recipeId: string,
  limit: number = 20,
  offset: number = 0
): Promise<{ data: ReviewWithAuthor[] | null; error: any }> {
  if (!isValidUUID(recipeId)) {
    console.warn('[ReviewService] Skipping review fetch - invalid recipe ID provided', { recipeId });
    return { data: [], error: null };
  }

  try {
    const { data, error } = await supabase.rpc('get_recipe_reviews', {
      p_recipe_id: recipeId,
      p_limit: limit,
      p_offset: offset,
    });

    if (error) {
      console.error('Error fetching reviews:', error);
      return { data: null, error };
    }

    return { data: data || [], error: null };
  } catch (error) {
    console.error('getRecipeReviews failed:', error);
    return { data: null, error };
  }
}

/**
 * Get review summary (total reviews and average rating) for a recipe
 */
export async function getRecipeReviewsSummary(
  recipeId: string
): Promise<{ data: ReviewSummary | null; error: any }> {
  if (!isValidUUID(recipeId)) {
    console.warn('[ReviewService] Skipping review summary fetch - invalid recipe ID provided', { recipeId });
    return {
      data: { total_reviews: 0, average_rating: 0 },
      error: null,
    };
  }

  try {
    const { data, error } = await supabase.rpc('get_recipe_reviews_summary', {
      p_recipe_id: recipeId,
    });

    if (error) {
      console.error('Error fetching review summary:', error);
      return { data: null, error };
    }

    // The function returns a single row with total_reviews and average_rating
    const summary = data?.[0] as ReviewSummary | undefined;

    return {
      data: summary || { total_reviews: 0, average_rating: 0 },
      error: null
    };
  } catch (error) {
    console.error('getRecipeReviewsSummary failed:', error);
    return { data: null, error };
  }
}

/**
 * Delete a review (only by the review author)
 */
export async function deleteReview(
  reviewId: string,
  userId: string
): Promise<{ success: boolean; error: any }> {
  try {
    const { error } = await supabase
      .from('reviews')
      .delete()
      .eq('id', reviewId)
      .eq('user_id', userId); // RLS will also enforce this

    if (error) {
      console.error('Error deleting review:', error);
      return { success: false, error };
    }

    return { success: true, error: null };
  } catch (error) {
    console.error('deleteReview failed:', error);
    return { success: false, error };
  }
}

/**
 * Update a review (only by the review author)
 */
export async function updateReview(
  reviewId: string,
  updates: Partial<Pick<ReviewInsert, 'rating' | 'difficulty' | 'comment_text'>>
): Promise<{ success: boolean; error: any }> {
  try {
    // Get authenticated user from session
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      console.error('Error getting authenticated user:', authError);
      return { success: false, error: { message: 'User not authenticated' } };
    }

    const userId = user.id;

    // Validate updates if provided
    if (updates.rating !== undefined && (updates.rating < 0 || updates.rating > 5)) {
      return {
        success: false,
        error: { message: 'Rating must be between 0 and 5' },
      };
    }

    if (updates.difficulty !== undefined && !['easy', 'medium', 'hard'].includes(updates.difficulty)) {
      return {
        success: false,
        error: { message: 'Difficulty must be easy, medium, or hard' },
      };
    }

    if (updates.comment_text !== undefined && (!updates.comment_text.trim() || updates.comment_text.length > 3000)) {
      return {
        success: false,
        error: { message: 'Review comment must be between 1 and 3000 characters' },
      };
    }

    const updateData: any = {
      updated_at: new Date().toISOString(),
    };

    if (updates.rating !== undefined) updateData.rating = updates.rating;
    if (updates.difficulty !== undefined) updateData.difficulty = updates.difficulty;
    if (updates.comment_text !== undefined) updateData.comment_text = updates.comment_text.trim();

    const { error } = await supabase
      .from('reviews')
      .update(updateData)
      .eq('id', reviewId)
      .eq('user_id', userId); // RLS will also enforce this

    if (error) {
      console.error('Error updating review:', error);
      return { success: false, error };
    }

    return { success: true, error: null };
  } catch (error) {
    console.error('updateReview failed:', error);
    return { success: false, error };
  }
}

/**
 * Get current user's reviews for specific recipe IDs
 * Useful for displaying reviews in cooking history
 */
export async function getUserRecipeReviews(
  recipeIds: string[]
): Promise<{ data: Map<string, Review> | null; error: any }> {
  try {
    if (recipeIds.length === 0) {
      return { data: new Map(), error: null };
    }

    // Get authenticated user from session
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      console.error('Error getting authenticated user:', authError);
      return { data: null, error: { message: 'User not authenticated' } };
    }

    const userId = user.id;

    // Fetch reviews for the specified recipe IDs
    const { data, error } = await supabase
      .from('reviews')
      .select('*')
      .eq('user_id', userId)
      .in('recipe_id', recipeIds);

    if (error) {
      console.error('Error fetching user reviews:', error);
      return { data: null, error };
    }

    // Convert array to Map keyed by recipe_id for easy lookup
    const reviewMap = new Map<string, Review>();
    data?.forEach((review: Review) => {
      reviewMap.set(review.recipe_id, review);
    });

    return { data: reviewMap, error: null };
  } catch (error) {
    console.error('getUserRecipeReviews failed:', error);
    return { data: null, error };
  }
}

