import React, { useEffect } from 'react';
import { View, Modal, Text, StyleSheet, Dimensions } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@contexts';
import { useTimedProgress } from '@hooks';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withRepeat,
  interpolate,
  Easing,
  useAnimatedProps,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { useRecipeStore } from '@stores';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CIRCLE_SIZE = 120;
const CIRCLE_STROKE_WIDTH = 8;
const CIRCLE_RADIUS = (CIRCLE_SIZE - CIRCLE_STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;

interface GeneratingModalProps {
  isVisible: boolean;
  progress: number;
  imageSkipped?: boolean;
  imageSkipReason?: string | null;
  imageRetryTime?: number | null;
}

export const GeneratingModal = ({
  isVisible,
  progress,
  imageSkipped = false,
  imageSkipReason,
  imageRetryTime,
}: GeneratingModalProps) => {
  const { colors } = useTheme();
  const { generationStep } = useRecipeStore();

  // Use timed progress hook to count 0-100 over 12 seconds
  const displayProgress = useTimedProgress({
    realProgress: progress,
    duration: 12000, // 12 seconds
  });

  // Modal entrance animation
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.9);
  const rotation = useSharedValue(0);

  // Progress animation
  const progressValue = useSharedValue(0);

  useEffect(() => {
    if (isVisible) {
      opacity.value = withTiming(1, { duration: 300, easing: Easing.out(Easing.ease) });
      scale.value = withSpring(1, { damping: 15, stiffness: 200 });
    } else {
      opacity.value = withTiming(0, { duration: 200 });
      scale.value = withTiming(0.9, { duration: 200 });
    }
  }, [isVisible]);

  // Continuous rotation animation
  useEffect(() => {
    if (isVisible) {
      rotation.value = withRepeat(
        withTiming(360, {
          duration: 3000,
          easing: Easing.linear,
        }),
        -1,
        false
      );
    }
  }, [isVisible]);

  // Animate progress value
  useEffect(() => {
    progressValue.value = withTiming(displayProgress / 100, {
      duration: 300,
      easing: Easing.out(Easing.ease),
    });
  }, [displayProgress]);

  const backdropAnimatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  const modalAnimatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  const iconAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const progressAnimatedProps = useAnimatedProps(() => {
    const strokeDashoffset = CIRCUMFERENCE * (1 - progressValue.value);
    return {
      strokeDashoffset,
    };
  });

  const progressPercentage = Math.floor(displayProgress);

  if (!isVisible) return null;

  return (
    <Modal visible={isVisible} transparent animationType="none">
      <Animated.View style={[styles.backdrop, backdropAnimatedStyle]}>
        <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={styles.container}>
          <Animated.View style={[styles.modal, modalAnimatedStyle]}>
            <LinearGradient
              colors={[colors.background, colors.backgroundSecondary]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.modalGradient}
            >
              {/* Circular Progress Ring */}
              <View style={styles.progressContainer}>
                <Svg width={CIRCLE_SIZE} height={CIRCLE_SIZE} style={styles.progressSvg}>
                  {/* Background Circle */}
                  <Circle
                    cx={CIRCLE_SIZE / 2}
                    cy={CIRCLE_SIZE / 2}
                    r={CIRCLE_RADIUS}
                    stroke={colors.backgroundSecondary}
                    strokeWidth={CIRCLE_STROKE_WIDTH}
                    fill="transparent"
                  />
                  {/* Progress Circle */}
                  <AnimatedCircle
                    cx={CIRCLE_SIZE / 2}
                    cy={CIRCLE_SIZE / 2}
                    r={CIRCLE_RADIUS}
                    stroke={colors.accentPrimary}
                    strokeWidth={CIRCLE_STROKE_WIDTH}
                    fill="transparent"
                    strokeDasharray={CIRCUMFERENCE}
                    strokeLinecap="round"
                    animatedProps={progressAnimatedProps}
                  />
                </Svg>

                {/* Icon in center */}
                <Animated.View style={[styles.iconContainer, iconAnimatedStyle]}>
                  <LinearGradient
                    colors={[colors.accentPrimary, colors.accentPrimary + '80']}
                    style={styles.iconGradient}
                  >
                    <Ionicons name="restaurant" size={40} color="#FFFFFF" />
                  </LinearGradient>
                </Animated.View>

                {/* Percentage Text */}
                <View style={styles.percentageContainer}>
                  <Text style={[styles.percentageText, { color: colors.text }]}>
                    {progressPercentage}%
                  </Text>
                </View>
              </View>

              {/* Title */}
              <Text style={[styles.title, { color: colors.text }]}>Creating Your Recipe</Text>

              {/* Step Description */}
              {generationStep && (
                <Text style={[styles.stepText, { color: colors.textSecondary }]} numberOfLines={2}>
                  {generationStep}
                </Text>
              )}

              {/* Image Skip Notice */}
              {imageSkipped && (
                <View style={[styles.noticeContainer, { backgroundColor: colors.backgroundSecondary + '80' }]}>
                  <Ionicons name="information-circle" size={20} color={colors.textSecondary} />
                  <Text style={[styles.noticeText, { color: colors.textSecondary }]}>
                    {imageSkipReason === 'quota-cooldown' && imageRetryTime
                      ? `Image generation temporarily unavailable. Will retry in ${Math.ceil((imageRetryTime - Date.now()) / 60000)} minutes.`
                      : imageSkipReason === 'manually-disabled'
                      ? 'Image generation is currently disabled.'
                      : 'Image generation temporarily unavailable - your recipe will still be created!'}
                  </Text>
                </View>
              )}
            </LinearGradient>
          </Animated.View>
        </View>
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    width: '100%',
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  modal: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 15,
  },
  modalGradient: {
    padding: 32,
    alignItems: 'center',
  },
  progressContainer: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    marginBottom: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressSvg: {
    position: 'absolute',
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconGradient: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  percentageContainer: {
    position: 'absolute',
    bottom: -8,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  percentageText: {
    fontSize: 14,
    fontWeight: '600',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  stepText: {
    fontSize: 15,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 22,
  },
  noticeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    marginTop: 16,
    gap: 8,
  },
  noticeText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
});
