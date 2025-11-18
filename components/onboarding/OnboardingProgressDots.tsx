import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import { useTheme } from '@contexts';

interface OnboardingProgressDotsProps {
  totalSlides: number;
  currentIndex: number;
}

export function OnboardingProgressDots({
  totalSlides,
  currentIndex,
}: OnboardingProgressDotsProps) {
  const { colors } = useTheme();

  // Safely handle null/undefined totalSlides
  const safeTotalSlides = Math.max(1, totalSlides || 0);
  const safeCurrentIndex = Math.max(0, Math.min(currentIndex || 0, safeTotalSlides - 1));

  // Create animated values for each dot
  const dotAnimations = useRef<Animated.Value[]>(
    Array.from({ length: safeTotalSlides }, () => new Animated.Value(0))
  ).current;

  useEffect(() => {
    // Animate the current dot to active state
    dotAnimations.forEach((anim, index) => {
      Animated.timing(anim, {
        toValue: index === safeCurrentIndex ? 1 : 0,
        duration: 200,
        useNativeDriver: false, // We need to animate color, not transform
      }).start();
    });
  }, [safeCurrentIndex, dotAnimations]);

  // Don't render if we have no slides
  if (safeTotalSlides <= 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      {dotAnimations.map((animation, index) => {
        const backgroundColor = animation.interpolate({
          inputRange: [0, 1],
          outputRange: [colors.border, colors.brandPrimaryDark],
        });

        const scale = animation.interpolate({
          inputRange: [0, 1],
          outputRange: [1, 1.2],
        });

        return (
          <Animated.View
            key={index}
            style={[
              styles.dot,
              {
                backgroundColor,
                transform: [{ scale }],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});


