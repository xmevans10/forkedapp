/**
 * Motion system for Forked app
 * Centralized animation constants for consistency
 */

export const motion = {
  // Scale values for press animations
  scale: {
    buttonPress: 0.97,
    chipPress: 0.96,
    cardPress: 0.98,
  },

  // Duration in milliseconds
  duration: {
    fast: 80,
    quick: 150,
    medium: 250,
    normal: 300,
    slow: 500,
  },

  // Spring configuration for Animated.spring
  spring: {
    press: {
      speed: 50,
      bounciness: 0,
    },
    bounce: {
      speed: 40,
      bounciness: 4,
    },
  },

  // Specific animation durations
  animation: {
    borderFadeIn: 80,
    chipBounce: 150,
    shadowFadeIn: 250,
    cardFadeIn: 300,
  },
} as const;

export type MotionScale = keyof typeof motion.scale;
export type MotionDuration = keyof typeof motion.duration;

