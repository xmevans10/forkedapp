import React, { useState } from 'react';
import { View, Modal, TouchableOpacity, StyleSheet, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text, Button, TextArea } from '@components/base';
import { useTheme } from '@contexts';
import { createReview } from '@services/reviewService';

interface RecipeReviewModalProps {
  visible: boolean;
  onClose: () => void;
  recipeId: string;
  recipeTitle?: string;
  onReviewSubmitted?: () => void;
  onSkip?: () => void;
}

const DIFFICULTY_OPTIONS = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
] as const;

type DifficultyOption = typeof DIFFICULTY_OPTIONS[number]['id'];

export const RecipeReviewModal: React.FC<RecipeReviewModalProps> = ({
  visible,
  onClose,
  recipeId,
  recipeTitle,
  onReviewSubmitted,
  onSkip,
}) => {
  const { colors } = useTheme();
  const [rating, setRating] = useState<number>(0);
  const [difficulty, setDifficulty] = useState<DifficultyOption>('medium');
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleStarPress = (starRating: number) => {
    // Allow 0.5 increments for finer control
    const newRating = rating === starRating ? starRating - 0.5 : starRating;
    setRating(Math.max(0, Math.min(5, newRating)));
  };

  const renderStars = () => {
    return (
      <View style={styles.starsContainer}>
        {[1, 2, 3, 4, 5].map((star) => {
          const isFull = rating >= star;
          const isHalf = rating >= star - 0.5 && rating < star;

          return (
            <TouchableOpacity
              key={star}
              onPress={() => handleStarPress(star)}
              style={styles.starButton}
            >
              <Ionicons
                name={isFull ? 'star' : isHalf ? 'star-half' : 'star-outline'}
                size={32}
                color={isFull || isHalf ? colors.accentPrimary : colors.textTertiary}
              />
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  const handleSubmit = async () => {
    if (rating === 0) {
      Alert.alert('Rating Required', 'Please select a star rating before submitting your review.');
      return;
    }

    setIsSubmitting(true);
    try {
      const reviewData = {
        recipe_id: recipeId,
        rating,
        difficulty,
        comment_text: comment.trim(),
      };

      const { data, error } = await createReview(reviewData);

      if (error) {
        console.error('Error submitting review:', error);
        Alert.alert('Error', 'Failed to submit review. Please try again.');
        return;
      }

      console.log('Review submitted successfully:', data);
      onReviewSubmitted?.();
      handleClose();
    } catch (error) {
      console.error('Unexpected error submitting review:', error);
      Alert.alert('Error', 'An unexpected error occurred. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSkip = () => {
    Alert.alert(
      'Skip Review',
      'Are you sure you want to skip leaving a review?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Skip', onPress: () => {
            onSkip?.();
            handleClose();
          }
        },
      ]
    );
  };

  const handleClose = () => {
    // Reset form state
    setRating(0);
    setDifficulty('medium');
    setComment('');
    setIsSubmitting(false);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text size="lg" weight="semibold" style={{ color: colors.text, flex: 1, textAlign: 'center' }}>
            Rate Recipe
          </Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Recipe Title */}
          {recipeTitle && (
            <View style={styles.section}>
              <Text size="base" weight="semibold" style={{ color: colors.text, marginBottom: 8 }}>
                How was your experience cooking:
              </Text>
              <Text size="lg" weight="bold" style={{ color: colors.text }}>
                {recipeTitle}
              </Text>
            </View>
          )}

          {/* Star Rating */}
          <View style={styles.section}>
            <Text size="base" weight="semibold" style={{ color: colors.text, marginBottom: 16 }}>
              Overall Rating
            </Text>
            <Text size="sm" style={{ color: colors.textSecondary, marginBottom: 12 }}>
              tap a star to rate
            </Text>
            {renderStars()}
            <Text size="sm" style={{ color: colors.textSecondary, marginTop: 8 }}>
              {rating > 0 ? `${rating} star${rating !== 1 ? 's' : ''}` : 'No rating selected'}
            </Text>
          </View>

          {/* Difficulty */}
          <View style={styles.section}>
            <Text size="base" weight="semibold" style={{ color: colors.text, marginBottom: 12 }}>
              Difficulty Level
            </Text>
            <View style={[styles.segmentedControl, { borderColor: colors.border }]}>
              {DIFFICULTY_OPTIONS.map((option, index) => {
                const isSelected = difficulty === option.id;

                return (
                  <View key={option.id} style={{ flex: 1 }}>
                    {/* Divider */}
                    {index > 0 && (
                      <View
                        style={[
                          styles.divider,
                          { backgroundColor: colors.border },
                        ]}
                      />
                    )}

                    <TouchableOpacity
                      onPress={() => setDifficulty(option.id)}
                      style={[
                        styles.segment,
                        {
                          backgroundColor: isSelected ? colors.accentPrimary : colors.card,
                        },
                      ]}
                      activeOpacity={0.8}
                    >
                      <Text
                        size="sm"
                        weight={isSelected ? 'semibold' : 'medium'}
                        style={{
                          color: isSelected ? 'white' : colors.text,
                        }}
                      >
                        {option.label}
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Comment */}
          <View style={styles.section}>
            <TextArea
              label="your review (optional)"
              placeholder="share your thoughts about this recipe... what did you like? what would you change?"
              value={comment}
              onChangeText={setComment}
              maxLength={3000}
              numberOfLines={6}
            />
          </View>
        </ScrollView>

        {/* Footer Actions */}
        <View style={[styles.footer, { borderTopColor: colors.border }]}>
          <View style={{ flex: 1, marginRight: 24 }}>
            <Button
              variant="ghost"
              size="md"
              onPress={handleSkip}
              disabled={isSubmitting}
            >
              skip
            </Button>
          </View>
          <View style={{ flex: 1 }}>
            <Button
              variant="primary"
              size="md"
              onPress={handleSubmit}
              loading={isSubmitting}
              disabled={rating === 0}
            >
              submit review
            </Button>
          </View>
        </View>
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
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  section: {
    marginBottom: 32,
  },
  starsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  starButton: {
    padding: 4,
  },
  segmentedControl: {
    flexDirection: 'row',
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
    minHeight: 44,
  },
  segment: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
  },
  divider: {
    position: 'absolute',
    right: 0,
    top: '15%',
    bottom: '15%',
    width: 1,
  },
  footer: {
    flexDirection: 'row',
    padding: 20,
    borderTopWidth: 1,
    paddingBottom: 40, // Extra padding for safe area
  },
});
