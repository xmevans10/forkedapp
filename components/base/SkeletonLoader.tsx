import { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import type { ViewStyle, DimensionValue } from 'react-native';
import { useTheme } from '@contexts';

interface SkeletonLoaderProps {
  width?: DimensionValue;
  height?: DimensionValue;
  borderRadius?: number;
  style?: ViewStyle;
  animationDuration?: number;
}

export function SkeletonLoader({
  width = '100%',
  height = 20,
  borderRadius = 4,
  style,
  animationDuration = 1500,
}: SkeletonLoaderProps) {
  const { colors } = useTheme();
  const shimmerAnimation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const shimmer = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnimation, {
          toValue: 1,
          duration: animationDuration,
          useNativeDriver: true,
        }),
        Animated.timing(shimmerAnimation, {
          toValue: 0,
          duration: animationDuration,
          useNativeDriver: true,
        }),
      ])
    );
    shimmer.start();

    return () => shimmer.stop();
  }, [animationDuration, shimmerAnimation]);

  const shimmerStyle = {
    opacity: shimmerAnimation.interpolate({
      inputRange: [0, 0.5, 1],
      outputRange: [0.3, 0.7, 0.3],
    }),
  };

  return (
    <View
      style={[
        {
          width,
          height,
          backgroundColor: colors.backgroundSecondary,
          borderRadius,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      <Animated.View
        style={[
          {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: colors.accentPrimary,
          },
          shimmerStyle,
        ]}
      />
    </View>
  );
}

interface RecipeCardSkeletonProps {
  style?: ViewStyle;
}

export function RecipeCardSkeleton({ style }: RecipeCardSkeletonProps) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        {
          backgroundColor: colors.card,
          borderRadius: 16,
          padding: 16,
          marginBottom: 16,
        },
        style,
      ]}
    >
      {/* Image skeleton */}
      <SkeletonLoader
        width="100%"
        height={200}
        borderRadius={12}
        style={{ marginBottom: 16 }}
      />
      
      {/* Title skeleton */}
      <SkeletonLoader
        width="80%"
        height={24}
        borderRadius={6}
        style={{ marginBottom: 12 }}
      />
      
      {/* Author skeleton */}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
        <SkeletonLoader
          width={32}
          height={32}
          borderRadius={16}
          style={{ marginRight: 8 }}
        />
        <SkeletonLoader
          width={120}
          height={16}
          borderRadius={4}
        />
      </View>
      
      {/* Stats skeleton */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <SkeletonLoader
          width={60}
          height={16}
          borderRadius={4}
        />
        <SkeletonLoader
          width={80}
          height={16}
          borderRadius={4}
        />
      </View>
    </View>
  );
}

interface GeneratingSkeletonProps {
  style?: ViewStyle;
}

export function GeneratingSkeleton({ style }: GeneratingSkeletonProps) {
  return (
    <View style={[{ flex: 1, padding: 24 }, style]}>
      {/* Header skeleton */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 32 }}>
        <SkeletonLoader
          width={200}
          height={32}
          borderRadius={8}
        />
        <SkeletonLoader
          width={40}
          height={40}
          borderRadius={20}
        />
      </View>

      {/* Content skeleton */}
      <View style={{ alignItems: 'center', flex: 1, justifyContent: 'center' }}>
        {/* Chef hat skeleton */}
        <SkeletonLoader
          width={80}
          height={80}
          borderRadius={40}
          style={{ marginBottom: 24 }}
        />
        
        {/* Title skeleton */}
        <SkeletonLoader
          width={250}
          height={28}
          borderRadius={8}
          style={{ marginBottom: 8 }}
        />
        
        {/* Subtitle skeleton */}
        <SkeletonLoader
          width={200}
          height={20}
          borderRadius={6}
          style={{ marginBottom: 32 }}
        />
        
        {/* Progress bar skeleton */}
        <SkeletonLoader
          width="100%"
          height={6}
          borderRadius={3}
          style={{ marginBottom: 8 }}
        />
        
        {/* Progress text skeleton */}
        <SkeletonLoader
          width={80}
          height={16}
          borderRadius={4}
          style={{ marginBottom: 40 }}
        />
        
        {/* Tips skeleton */}
        <View style={{ alignSelf: 'stretch' }}>
          <SkeletonLoader
            width={180}
            height={16}
            borderRadius={4}
            style={{ marginBottom: 12 }}
          />
          
          {[1, 2, 3, 4].map((item) => (
            <View key={item} style={{ marginBottom: 8 }}>
              <SkeletonLoader
                width="100%"
                height={16}
                borderRadius={4}
              />
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}
