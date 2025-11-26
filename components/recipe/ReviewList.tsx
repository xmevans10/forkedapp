import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, EmptyState, Avatar, Button } from '@components/base';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores';
import type { ReviewWithAuthor, ReviewSummary } from '@types';
import { getRecipeReviews, getRecipeReviewsSummary, deleteReview } from '@services/reviewService';

export interface ReviewListProps {
  /** Recipe ID to fetch reviews for */
  recipeId: string;
  /** Whether to show the summary header */
  showSummary?: boolean;
  /** Maximum number of reviews to show initially */
  maxReviews?: number;
}

export const ReviewList: React.FC<ReviewListProps> = ({
  recipeId,
  showSummary = true,
  maxReviews = 10,
}) => {
  const { colors } = useTheme();
  const { user } = useAuthStore();
  const [reviews, setReviews] = useState<ReviewWithAuthor[]>([]);
  const [summary, setSummary] = useState<ReviewSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadReviewsCallback = useCallback(async () => {
    try {
      setIsLoading(true);

      // Load summary and initial reviews
      const [summaryResult, reviewsResult] = await Promise.all([
        showSummary
          ? getRecipeReviewsSummary(recipeId)
          : Promise.resolve({ data: null, error: null }),
        getRecipeReviews(recipeId, maxReviews, 0),
      ]);

      if (summaryResult.error) {
        console.error('Error loading review summary:', summaryResult.error);
      } else {
        setSummary(summaryResult.data);
      }

      if (reviewsResult.error) {
        console.error('Error loading reviews:', reviewsResult.error);
        Alert.alert('error', 'failed to load reviews. please try again.');
      } else {
        setReviews(reviewsResult.data || []);
        setHasMore((reviewsResult.data || []).length >= maxReviews);
      }
    } catch (error) {
      console.error('Unexpected error loading reviews:', error);
      Alert.alert('error', 'an unexpected error occurred. please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [recipeId, showSummary, maxReviews]);

  useEffect(() => {
    loadReviewsCallback();
  }, [loadReviewsCallback]);

  const loadMoreReviews = async () => {
    if (isLoadingMore || !hasMore) return;

    try {
      setIsLoadingMore(true);
      const result = await getRecipeReviews(recipeId, maxReviews, reviews.length);

      if (result.error) {
        console.error('Error loading more reviews:', result.error);
      } else {
        const newReviews = result.data || [];
        setReviews(prev => [...prev, ...newReviews]);
        setHasMore(newReviews.length >= maxReviews);
      }
    } catch (error) {
      console.error('Unexpected error loading more reviews:', error);
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    Alert.alert(
      'delete review',
      'are you sure you want to delete this review? this action cannot be undone.',
      [
        { text: 'cancel', style: 'cancel' },
        {
          text: 'delete',
          style: 'destructive',
          onPress: async () => {
            setDeletingId(reviewId);
            try {
              const result = await deleteReview(reviewId, user?.id || '');
              if (result.error) {
                Alert.alert('error', 'failed to delete review. please try again.');
              } else {
                // Remove from local state and refresh summary
                setReviews(prev => prev.filter(r => r.id !== reviewId));
                if (showSummary) {
                  const summaryResult = await getRecipeReviewsSummary(recipeId);
                  if (!summaryResult.error) {
                    setSummary(summaryResult.data);
                  }
                }
              }
            } catch (error) {
              console.error('Error deleting review:', error);
              Alert.alert('error', 'an unexpected error occurred. please try again.');
            } finally {
              setDeletingId(null);
            }
          },
        },
      ]
    );
  };

  const renderStars = (rating: number) => {
    return (
      <View style={styles.starsContainer}>
        {[1, 2, 3, 4, 5].map((star) => (
          <Ionicons
            key={star}
            name={rating >= star ? 'star' : rating >= star - 0.5 ? 'star-half' : 'star-outline'}
            size={16}
            color={rating >= star ? colors.accentPrimary : colors.textTertiary}
          />
        ))}
      </View>
    );
  };

  const renderReviewItem = (review: ReviewWithAuthor) => {
    const isOwnReview = user?.id === review.user_id;
    const isDeleting = deletingId === review.id;

    return (
      <View key={review.id} style={[styles.reviewItem, { borderBottomColor: colors.border }]}>
        <View style={styles.reviewHeader}>
          <View style={styles.userInfo}>
            <Avatar
              uri={review.author_avatar_url}
              fallbackText={review.author_username?.[0]?.toUpperCase() || '?'}
              customSize={32}
            />
            <View style={styles.userDetails}>
              <Text size="sm" weight="semibold" style={{ color: colors.text }}>
                {review.author_display_name || review.author_username || 'Anonymous'}
              </Text>
              <View style={styles.reviewMeta}>
                {renderStars(review.rating)}
                <Text size="xs" style={{ color: colors.textSecondary, marginLeft: 8 }}>
                  • {review.difficulty}
                </Text>
                <Text size="xs" style={{ color: colors.textSecondary, marginLeft: 8 }}>
                  • {new Date(review.created_at).toLocaleDateString()}
                </Text>
              </View>
            </View>
          </View>

          {isOwnReview && (
            <TouchableOpacity
              onPress={() => handleDeleteReview(review.id)}
              disabled={isDeleting}
              style={styles.deleteButton}
            >
              {isDeleting ? (
                <ActivityIndicator size="small" color={colors.textTertiary} />
              ) : (
                <Ionicons name="trash-outline" size={16} color={colors.textTertiary} />
              )}
            </TouchableOpacity>
          )}
        </View>

        {review.comment_text && (
          <Text size="sm" style={{ color: colors.text, marginTop: 8, lineHeight: 20 }}>
            {review.comment_text}
          </Text>
        )}
      </View>
    );
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.accentPrimary} />
      </View>
    );
  }

  const displayedReviews = showAll ? reviews : reviews.slice(0, maxReviews);

  return (
    <View style={styles.container}>
      {/* Summary Header */}
      {showSummary && summary && summary.total_reviews > 0 && (
        <View style={[styles.summaryContainer, { borderBottomColor: colors.border }]}>
          <View style={styles.summaryContent}>
            <View style={styles.ratingSummary}>
              <Text size="xl" weight="bold" style={{ color: colors.text }}>
                {summary.average_rating.toFixed(1)}
              </Text>
              {renderStars(summary.average_rating)}
              <Text size="sm" style={{ color: colors.textSecondary, marginTop: 4 }}>
                {summary.total_reviews} review{summary.total_reviews !== 1 ? 's' : ''}
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* Reviews List */}
      {reviews.length === 0 ? (
        <View style={styles.emptyState}>
          <EmptyState
            icon="star-outline"
            title="no reviews yet"
            description="be the first to share your experience cooking this recipe!"
          />
        </View>
      ) : (
        <>
          <ScrollView showsVerticalScrollIndicator={false}>
            {displayedReviews.map(renderReviewItem)}

            {/* Load More Button */}
            {hasMore && !showAll && (
              <View style={styles.loadMoreContainer}>
                <Button
                  variant="ghost"
                  size="sm"
                  onPress={loadMoreReviews}
                  loading={isLoadingMore}
                  disabled={isLoadingMore}
                >
                  Load More Reviews
                </Button>
              </View>
            )}

            {/* Show All/Less Toggle */}
            {reviews.length > maxReviews && (
              <View style={styles.showAllContainer}>
                <TouchableOpacity
                  onPress={() => setShowAll(!showAll)}
                  style={styles.showAllButton}
                >
                  <Text size="sm" weight="medium" style={{ color: colors.accentPrimary }}>
                    {showAll ? 'show less' : `show all ${reviews.length} reviews`}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  summaryContainer: {
    borderBottomWidth: 1,
    paddingVertical: 20,
    paddingHorizontal: 16,
  },
  summaryContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingSummary: {
    alignItems: 'center',
  },
  starsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 32,
  },
  reviewItem: {
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  userDetails: {
    marginLeft: 12,
    flex: 1,
  },
  reviewMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  deleteButton: {
    padding: 8,
    marginRight: -8,
  },
  loadMoreContainer: {
    padding: 16,
    alignItems: 'center',
  },
  showAllContainer: {
    padding: 16,
    alignItems: 'center',
  },
  showAllButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
});
