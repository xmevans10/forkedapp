import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { formatDuration } from '@utils/formatting';
import type { CompletionHistoryItem } from '@stores/recipe/slices/cookingModeSlice';
import type { RecipeInfo } from '@hooks/useCookingHistory';

interface HistoryItemProps {
  item: CompletionHistoryItem;
  recipeInfo: RecipeInfo | undefined;
}

const DIFFICULTY_COLORS = {
  easy: { bg: '#10b98140', text: '#10b981', label: 'Easy' },
  medium: { bg: '#f59e0b40', text: '#f59e0b', label: 'Medium' },
  hard: { bg: '#ef444440', text: '#ef4444', label: 'Hard' },
};

export function HistoryItem({ item, recipeInfo }: HistoryItemProps) {
  const { colors } = useTheme();

  const handlePress = () => {
    router.push(`/recipe/${item.recipeId}`);
  };

  const formatCompletionTime = (timestamp: number): string => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const recipeTitle = recipeInfo?.title || 'Unknown Recipe';
  const review = recipeInfo?.review;

  const renderStars = (rating: number) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      const isFull = rating >= i;
      const isHalf = rating >= i - 0.5 && rating < i;

      stars.push(
        <Ionicons
          key={i}
          name={isFull ? 'star' : isHalf ? 'star-half' : 'star-outline'}
          size={20}
          color={isFull || isHalf ? '#fbbf24' : colors.textTertiary}
          style={{ marginRight: 2 }}
        />
      );
    }
    return stars;
  };

  return (
    <TouchableOpacity
      style={[
        styles.container,
        {
          backgroundColor: colors.backgroundSecondary,
          borderColor: colors.border + '20',
        },
      ]}
      onPress={handlePress}
      activeOpacity={0.7}
    >
      {/* Recipe Title - Secondary */}
      <View style={styles.titleSection}>
        <Text size="sm" weight="semibold" style={{ color: colors.textSecondary, flex: 1 }}>
          {recipeTitle}
        </Text>
        <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
      </View>

      {/* Review Section - Primary */}
      {review ? (
        <View style={styles.reviewSection}>
          {/* Stars and Difficulty */}
          <View style={styles.ratingRow}>
            <View style={styles.starsContainer}>
              {renderStars(review.rating)}
            </View>
            <View
              style={[
                styles.difficultyBadge,
                {
                  backgroundColor: DIFFICULTY_COLORS[review.difficulty].bg,
                  borderColor: DIFFICULTY_COLORS[review.difficulty].text + '40',
                },
              ]}
            >
              <Text
                size="xs"
                weight="semibold"
                style={{
                  color: DIFFICULTY_COLORS[review.difficulty].text,
                  textTransform: 'lowercase',
                }}
              >
                {DIFFICULTY_COLORS[review.difficulty].label}
              </Text>
            </View>
          </View>

          {/* Review Notes */}
          {review.comment_text && review.comment_text.trim() && (
            <View style={styles.notesContainer}>
              <Text
                size="sm"
                style={{ color: colors.text, lineHeight: 20 }}
                numberOfLines={2}
              >
                {review.comment_text}
              </Text>
            </View>
          )}
        </View>
      ) : (
        <View style={styles.noReviewSection}>
          <Ionicons name="star-outline" size={18} color={colors.textTertiary} />
          <Text size="sm" style={{ color: colors.textTertiary, marginLeft: 8 }}>
            no review yet
          </Text>
        </View>
      )}

      {/* Duration and Time - Tertiary */}
      <View style={styles.metaSection}>
        <Ionicons name="time-outline" size={14} color={colors.textTertiary} />
        <Text size="xs" style={{ color: colors.textTertiary, marginLeft: 4 }}>
          {formatDuration(item.durationMs)} • {formatCompletionTime(item.completedAt)}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    marginBottom: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  titleSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  reviewSection: {
    marginBottom: 10,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  starsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  difficultyBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  notesContainer: {
    marginTop: 4,
  },
  noReviewSection: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    marginBottom: 10,
  },
  metaSection: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(128, 128, 128, 0.1)',
  },
});


