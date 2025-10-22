import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, DimensionValue } from 'react-native';
import { useTheme } from '@contexts';

export interface SkeletonProps {
  /** Width of skeleton */
  width?: DimensionValue;
  /** Height of skeleton */
  height?: number;
  /** Border radius */
  borderRadius?: number;
  /** Custom className for NativeWind */
  className?: string;
}

export const Skeleton = ({
  width = '100%',
  height = 20,
  borderRadius = 4,
  className = '',
}: SkeletonProps) => {
  const { colors } = useTheme();
  const opacity = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.3,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();

    return () => animation.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        styles.skeleton,
        {
          width,
          height,
          borderRadius,
          backgroundColor: colors.border,
          opacity,
        },
      ]}
      className={className}
    />
  );
};

const styles = StyleSheet.create({
  skeleton: {
    overflow: 'hidden',
  },
});

