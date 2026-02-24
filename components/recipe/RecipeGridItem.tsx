import { TouchableOpacity, View, StyleSheet, PixelRatio } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@contexts';
import { LinearGradient } from 'expo-linear-gradient';
import { OptimizedImage, Text } from '@components/base';
import { getImageVariantUrl } from '@utils';

interface RecipeGridItemProps {
  recipe: {
    id: string;
    title: string;
    image_url?: string;
    style?: string;
    prep_time?: number;
    cook_time?: number;
    likes_count?: number;
  };
  onPress: () => void;
  showOverlay?: boolean;
  size?: number;
}

export const RecipeGridItem: React.FC<RecipeGridItemProps> = ({
  recipe,
  onPress,
  showOverlay = false,
  size = 120,
}) => {
  const { colors } = useTheme();
  const pixelSize = Math.round(size * PixelRatio.get());
  const imageUrl = getImageVariantUrl(recipe.image_url, {
    width: pixelSize,
    height: pixelSize,
    quality: 80,
    resize: 'cover',
  });

  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.container, { width: size, height: size }]}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={`View recipe: ${recipe.title}`}
      accessibilityHint="Double tap to view recipe details"
    >
      <View style={[styles.imageContainer, { backgroundColor: colors.backgroundSecondary }]}>
        {imageUrl ? (
          <OptimizedImage
            source={imageUrl}
            style={StyleSheet.absoluteFillObject}
            priority="normal"
            showRetryButton={false}
            telemetryContext={{
              component: 'RecipeGridItem',
              recipeId: recipe.id,
            }}
          />
        ) : (
          <View style={styles.fallbackContainer}>
            <Ionicons name="restaurant" size={32} color={colors.textSecondary} />
          </View>
        )}
        
        {/* Overlay with title and stats */}
        {showOverlay && (
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.7)']}
            style={styles.overlay}
          >
            <View style={styles.overlayContent}>
              <Text 
                size="xs" 
                weight="bold" 
                style={styles.overlayTitle}
                numberOfLines={2}
              >
                {recipe.title}
              </Text>
              <View style={styles.overlayStats}>
                {recipe.likes_count !== undefined && (
                  <View style={styles.statItem}>
                    <Ionicons name="heart" size={10} color="#FFFFFF" />
                    <Text size="xs" weight="medium" style={styles.statText}>
                      {recipe.likes_count}
                    </Text>
                  </View>
                )}
                {recipe.cook_time && (
                  <View style={styles.statItem}>
                    <Ionicons name="time-outline" size={10} color="#FFFFFF" />
                    <Text size="xs" weight="medium" style={styles.statText}>
                      {recipe.cook_time}m
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </LinearGradient>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    margin: 1,
  },
  imageContainer: {
    flex: 1,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  fallbackContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '50%',
    justifyContent: 'flex-end',
  },
  overlayContent: {
    padding: 8,
  },
  overlayTitle: {
    color: '#FFFFFF',
    marginBottom: 4,
  },
  overlayStats: {
    flexDirection: 'row',
    gap: 8,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  statText: {
    color: '#FFFFFF',
  },
});
