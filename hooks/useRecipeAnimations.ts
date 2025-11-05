import { useEffect, useRef } from 'react';
import { Animated } from 'react-native';
import { motion } from '@constants/motion';

/**
 * Parallax header animation hook
 * @param scrollY - Animated value for scroll position
 * @param headerHeight - Height of the header in pixels
 * @returns Animated style for header transform
 */
export function useParallaxHeader(scrollY: Animated.Value, headerHeight: number) {
  const translateY = scrollY.interpolate({
    inputRange: [0, headerHeight],
    outputRange: [0, -headerHeight * 0.3],
    extrapolate: 'clamp',
  });

  const scale = scrollY.interpolate({
    inputRange: [-100, 0],
    outputRange: [1.15, 1],
    extrapolate: 'clamp',
  });

  const headerStyle = {
    transform: [
      { translateY },
      { scale },
    ],
  };

  return headerStyle;
}

/**
 * Tab indicator animation hook
 * @param activeTab - Current active tab index
 * @param tabWidths - Array of tab widths
 * @returns Animated style for tab indicator
 */
export function useTabIndicator(activeTab: number, tabWidths: number[]) {
  const translateX = tabWidths.slice(0, activeTab).reduce((sum, width) => sum + width, 0);
  const width = tabWidths[activeTab] || 0;
  
  const indicatorStyle = {
    transform: [{ translateX }],
    width,
  };

  return indicatorStyle;
}

/**
 * Like button animation hook
 * @returns Object with animated style and press handler
 */
export function useLikeAnimation() {
  const scale = useRef(new Animated.Value(1)).current;
  
  const animatedStyle = {
    transform: [{ scale }],
  };

  const onLike = () => {
    Animated.sequence([
      Animated.spring(scale, {
        toValue: 1.25,
        useNativeDriver: true,
        tension: 200,
        friction: 12,
      }),
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
        tension: 200,
        friction: 12,
      }),
    ]).start();
  };

  return { animatedStyle, onLike };
}

/**
 * Checkbox animation hook
 * @param checked - Whether checkbox is checked
 * @returns Animated style for checkbox
 */
export function useCheckboxAnimation(checked: boolean) {
  const scale = useRef(new Animated.Value(checked ? 1 : 0)).current;
  const opacity = useRef(new Animated.Value(checked ? 1 : 0)).current;

  useEffect(() => {
    if (checked) {
      Animated.parallel([
        Animated.spring(scale, {
          toValue: 1,
          useNativeDriver: true,
          tension: 180,
          friction: 16,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.spring(scale, {
          toValue: 0,
          useNativeDriver: true,
          tension: 180,
          friction: 16,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [checked, scale, opacity]);

  const animatedStyle = {
    transform: [{ scale }],
    opacity,
  };

  return animatedStyle;
}

/**
 * Fade in up animation for card entry
 * @param index - Index of the item for stagger
 * @returns Animated style for fade in up
 */
export function useFadeInUp(index: number) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(50)).current;

  useEffect(() => {
    const delay = index * 60; // 60ms stagger
    
    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    }, delay);

    return () => clearTimeout(timer);
  }, [index, opacity, translateY]);

  const animatedStyle = {
    opacity,
    transform: [{ translateY }],
  };

  return animatedStyle;
}

/**
 * Press feedback animation
 * @returns Object with animated style and press handlers
 */
export function usePressFeedback() {
  const scale = useRef(new Animated.Value(1)).current;

  const animatedStyle = {
    transform: [{ scale }],
  };

  const onPressIn = () => {
    Animated.spring(scale, {
      toValue: motion.scale.buttonPress,
      useNativeDriver: true,
      ...motion.spring.press,
    }).start();
  };

  const onPressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      ...motion.spring.press,
    }).start();
  };

  return { animatedStyle, onPressIn, onPressOut };
}
