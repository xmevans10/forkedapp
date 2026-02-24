/**
 * Optimized Image Component
 * Uses Expo Image for better performance, caching, and loading states
 */

import { Image, ImageProps } from 'expo-image';
import { View, ActivityIndicator, StyleSheet, TouchableOpacity } from 'react-native';
import { useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@contexts';
import { Text } from './Text';
import {
  logImageRetryClicked,
  logImageRetrySuccess,
  logImageRetryFailed,
  logImageLoadStart,
  logImageLoadEnd,
  logImageLoadError,
} from '@utils/telemetry';

interface OptimizedImageProps extends Omit<ImageProps, 'source'> {
  source: string | null | undefined;
  placeholder?: string; // Blurhash or thumb URI
  showPlaceholder?: boolean;
  aspectRatio?: number; // e.g., 16/9, 1/1, 4/3
  onRetry?: () => void;
  maxRetries?: number;
  showRetryButton?: boolean;
  telemetryContext?: Record<string, any>;
}

export const OptimizedImage = ({
  source,
  placeholder,
  showPlaceholder = true,
  aspectRatio,
  onRetry,
  maxRetries = 3,
  showRetryButton = true,
  telemetryContext,
  style,
  ...props
}: OptimizedImageProps) => {
  const { colors } = useTheme();
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [isRetrying, setIsRetrying] = useState(false);
  const loadStartRef = useRef<number | null>(null);

  const { onLoad: onLoadProp, onError: onErrorProp, onLoadStart: onLoadStartProp, ...imageProps } = props;

  // Determine image source
  const imageSource: ImageProps['source'] | null = source ? { uri: source } : null;

  const handleRetry = async () => {
    if (retryCount >= maxRetries) return;
    
    setIsRetrying(true);
    setHasError(false);
    setIsLoading(true);
    setRetryCount(prev => prev + 1);
    
    // Log retry attempt
    logImageRetryClicked(source || '', `attempt_${retryCount + 1}`);
    
    const retryStart = Date.now();
    try {
      if (onRetry) {
        await onRetry();
      }
      
      // Simulate a brief delay to show retry state
      setTimeout(() => {
        setIsRetrying(false);
        logImageRetrySuccess(source || '', Date.now() - retryStart);
      }, 500);
    } catch (error) {
      setIsRetrying(false);
      setHasError(true);
      const message = error instanceof Error ? error.message : 'Unknown error';
      logImageRetryFailed(source || '', message, Date.now() - retryStart);
    }
  };

  const handleError: ImageProps['onError'] = (event) => {
    setIsLoading(false);
    setHasError(true);
    setIsRetrying(false);
    if (source) {
      const message = typeof event?.error === 'string' ? event.error : 'unknown_error';
      logImageLoadError(source, message, telemetryContext);
    }
    onErrorProp?.(event);
  };

  const handleLoad: ImageProps['onLoad'] = (event) => {
    setIsLoading(false);
    setHasError(false);
    setIsRetrying(false);
    setRetryCount(0); // Reset retry count on successful load
    if (source && loadStartRef.current) {
      const durationMs = Date.now() - loadStartRef.current;
      const cacheHitLikely = durationMs < 60;
      logImageLoadEnd(source, durationMs, cacheHitLikely, telemetryContext);
    }
    onLoadProp?.(event);
  };

  const handleLoadStart: ImageProps['onLoadStart'] = (event) => {
    loadStartRef.current = Date.now();
    if (source) {
      logImageLoadStart(source, telemetryContext);
    }
    onLoadStartProp?.(event);
  };

  if (!imageSource) {
    return (
      <View
        style={[
          styles.container,
          aspectRatio ? { aspectRatio } : undefined,
          { backgroundColor: colors.border },
          style,
        ]}
      >
        {showPlaceholder && (
          <View style={styles.errorContent}>
            <Ionicons name="image-outline" size={32} color={colors.textSecondary} />
            <Text size="sm" style={{ color: colors.textSecondary, marginTop: 8, textAlign: 'center' }}>
              No image available
            </Text>
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={[styles.container, aspectRatio ? { aspectRatio } : undefined, style]}>
      <Image
        source={imageSource}
        placeholder={placeholder}
        contentFit="cover"
        transition={200}
        onLoadStart={handleLoadStart}
        onLoad={handleLoad}
        onError={handleError}
        style={StyleSheet.absoluteFillObject}
        cachePolicy="memory-disk" // Cache in memory and on disk
        {...imageProps}
      />
      
      {isLoading && showPlaceholder && (
        <View style={[styles.loadingOverlay, { backgroundColor: colors.border }]}>
          <ActivityIndicator size="small" color={colors.textSecondary} />
        </View>
      )}
      
      {hasError && showPlaceholder && (
        <View style={[styles.errorOverlay, { backgroundColor: colors.border }]}>
          <View style={styles.errorContent}>
            <Ionicons name="image-outline" size={32} color={colors.textSecondary} />
            <Text size="sm" style={{ color: colors.textSecondary, marginTop: 8, textAlign: 'center' }}>
              Failed to load image
            </Text>
            {showRetryButton && retryCount < maxRetries && (
              <TouchableOpacity
                style={[styles.retryButton, { backgroundColor: colors.accentPrimary }]}
                onPress={handleRetry}
                disabled={isRetrying}
              >
                {isRetrying ? (
                  <ActivityIndicator size="small" color="white" />
                ) : (
                  <Text size="sm" weight="medium" style={{ color: 'white' }}>
                    Retry
                  </Text>
                )}
              </TouchableOpacity>
            )}
            {retryCount >= maxRetries && (
              <Text size="xs" style={{ color: colors.textSecondary, marginTop: 4, textAlign: 'center' }}>
                Max retries reached
              </Text>
            )}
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
  errorContent: {
    alignItems: 'center',
    padding: 16,
  },
  retryButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 12,
  },
});
