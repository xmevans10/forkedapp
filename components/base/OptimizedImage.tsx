/**
 * Optimized Image Component
 * Uses Expo Image for better performance, caching, and loading states
 */

import { Image, ImageProps } from 'expo-image';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useState } from 'react';
import { useTheme } from '@contexts';

interface OptimizedImageProps extends Omit<ImageProps, 'source'> {
  source: string | null | undefined;
  placeholder?: string; // Blurhash or thumb URI
  showPlaceholder?: boolean;
  aspectRatio?: number; // e.g., 16/9, 1/1, 4/3
}

export const OptimizedImage = ({
  source,
  placeholder,
  showPlaceholder = true,
  aspectRatio,
  style,
  ...props
}: OptimizedImageProps) => {
  const { colors } = useTheme();
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  // Determine image source
  const imageSource = source ? { uri: source } : null;

  // If no source and no placeholder, show placeholder
  if (!imageSource && !placeholder) {
    return (
      <View 
        style={[
          styles.container,
          aspectRatio && { aspectRatio },
          { backgroundColor: colors.border },
          style
        ]}
      >
        {showPlaceholder && (
          <View style={styles.placeholder}>
            <ActivityIndicator size="small" color={colors.textSecondary} />
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={[styles.container, aspectRatio && { aspectRatio }, style]}>
      <Image
        source={imageSource!}
        placeholder={placeholder}
        contentFit="cover"
        transition={200}
        onLoad={() => setIsLoading(false)}
        onError={() => {
          setIsLoading(false);
          setHasError(true);
        }}
        style={StyleSheet.absoluteFillObject}
        cachePolicy="memory-disk" // Cache in memory and on disk
        {...props}
      />
      
      {isLoading && showPlaceholder && (
        <View style={[styles.loadingOverlay, { backgroundColor: colors.border }]}>
          <ActivityIndicator size="small" color={colors.textSecondary} />
        </View>
      )}
      
      {hasError && showPlaceholder && (
        <View style={[styles.errorOverlay, { backgroundColor: colors.border }]}>
          <View style={styles.errorIcon}>
            <ActivityIndicator size="small" color={colors.textSecondary} />
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    backgroundColor: '#f0f0f0',
  },
  placeholder: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorIcon: {
    padding: 8,
  },
});



