import { useEffect, useRef, useState } from 'react';
import { View, TouchableOpacity, StyleSheet, Animated, Easing, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text, Button } from '@components/base';
import { useTheme } from '@contexts';
import { useRecipeStore } from '@stores';
import { useRouter } from 'expo-router';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const COPY_STRINGS = [
  'choosing the best ingredients',
  'crafting the perfect flavors',
  'blending culinary techniques',
  'creating delicious magic',
  'making something extraordinary',
  'selecting premium ingredients',
  'balancing flavors perfectly',
  'perfecting the technique',
  'adding the finishing touches',
  'bringing it all together',
  'creating culinary harmony',
  'developing rich flavors',
  'mastering the craft',
  'transforming simple ingredients',
  'elevating every detail',
  'crafting with precision',
  'building complex flavors',
  'refining the recipe',
  'combining techniques',
  'enhancing the experience',
  'perfecting the balance',
  'creating something special',
  'bringing flavors to life',
  'developing the perfect dish',
  'crafting your recipe',
];

// Wallpaper asset provided by the user (project root)
const WALLPAPER_SOURCE = require('../715f4d0d-32c4-44e6-9217-e389e79e4040.png');

interface CopyItem {
  id: string;
  text: string;
  opacity: Animated.Value;
  position: Animated.Value;
}

export default function GeneratingScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { currentRecipe, isGenerating, error, clearCurrentRecipe, originalRecipeId } = useRecipeStore();
  
  // Animation refs
  const backgroundOffset = useRef(new Animated.Value(0)).current;
  const animatedProgress = useRef(new Animated.Value(0)).current;
  const [displayProgress, setDisplayProgress] = useState(0);
  const [copyItems, setCopyItems] = useState<CopyItem[]>([]);
  const copyIndexRef = useRef(0);
  const currentProgressRef = useRef(0);
  
  // Time-based progress refs
  const startTimeRef = useRef<number | null>(null);
  const timeBasedProgressRef = useRef(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const hasCompletedRef = useRef(false);

  // Initialize copy animation items
  useEffect(() => {
    const items: CopyItem[] = COPY_STRINGS.map((text, idx) => ({
      id: `copy-${idx}`,
      text,
      opacity: new Animated.Value(idx === 0 ? 1 : 0),
      position: new Animated.Value(idx === 0 ? 0 : 100),
    }));
    setCopyItems(items);
  }, []);

  // Background animation - move diagonally upward
  useEffect(() => {
    const backgroundAnimation = Animated.loop(
      Animated.timing(backgroundOffset, {
        toValue: 1,
        duration: 10000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    backgroundAnimation.start();

    return () => {
      backgroundAnimation.stop();
    };
  }, []);

  // Cycling copy animation
  useEffect(() => {
    if (copyItems.length === 0) return;

    const copyInterval = setInterval(() => {
      const currentIndex = copyIndexRef.current;
      const nextIndex = (currentIndex + 1) % copyItems.length;

      // Fade out current
      Animated.timing(copyItems[currentIndex].opacity, {
        toValue: 0,
        duration: 500,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }).start();

      Animated.timing(copyItems[currentIndex].position, {
        toValue: -100,
        duration: 500,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }).start();

      // Fade in next
      Animated.timing(copyItems[nextIndex].opacity, {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }).start();

      Animated.timing(copyItems[nextIndex].position, {
        toValue: 0,
        duration: 500,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }).start();

      copyIndexRef.current = nextIndex;
    }, 4000);

    return () => clearInterval(copyInterval);
  }, [copyItems]);

  // Reset progress state when generation starts
  useEffect(() => {
    if (isGenerating) {
      startTimeRef.current = null;
      timeBasedProgressRef.current = 0;
      hasCompletedRef.current = false;
      currentProgressRef.current = 0;
      animatedProgress.setValue(0);
      setDisplayProgress(0);
      
      // Clean up any existing interval
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }
  }, [isGenerating]);

  // Time-based progress: 0-80% over 10 seconds while generating
  useEffect(() => {
    if (!isGenerating) {
      // Clean up interval when generation stops
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    // Start timer when generation begins
    if (startTimeRef.current === null && isGenerating) {
      startTimeRef.current = Date.now();
      timeBasedProgressRef.current = 0;
      hasCompletedRef.current = false;
    }

    // Set up interval to gradually increase progress to 80% over 10 seconds
    if (!intervalRef.current && startTimeRef.current !== null) {
      const DURATION = 10000; // 10 seconds
      const TARGET_PROGRESS = 80; // Cap at 80% during generation
      const UPDATE_INTERVAL = 50; // Update every 50ms for smooth animation

      intervalRef.current = setInterval(() => {
        if (!isGenerating || hasCompletedRef.current) {
          if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
          }
          return;
        }

        const elapsed = Date.now() - (startTimeRef.current || Date.now());
        const timeBasedProgress = Math.min(TARGET_PROGRESS, (elapsed / DURATION) * TARGET_PROGRESS);
        timeBasedProgressRef.current = timeBasedProgress;

        // Animate to the time-based progress
        const current = currentProgressRef.current ?? 0;
        if (Math.abs(timeBasedProgress - current) > 0.5) {
          currentProgressRef.current = timeBasedProgress;
          Animated.timing(animatedProgress, {
            toValue: timeBasedProgress,
            duration: 300,
            easing: Easing.out(Easing.ease),
            useNativeDriver: false,
          }).start();
        }
      }, UPDATE_INTERVAL);
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isGenerating]);

  // Guard: redirect if no generation is in progress and no current recipe
  useEffect(() => {
    if (!isGenerating && !currentRecipe && !error) {
      // No generation in progress, redirect to cookbook drafts
      router.replace('/(tabs)/cookbook?tab=drafts');
    }
  }, [isGenerating, currentRecipe, error, router]);

  // When generation completes, animate to 100%
  useEffect(() => {
    if (!isGenerating && currentRecipe && !error && !hasCompletedRef.current) {
      hasCompletedRef.current = true;

      // Clean up time-based interval
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }

      // Animate to 100%
      currentProgressRef.current = 100;
      Animated.timing(animatedProgress, {
        toValue: 100,
        duration: 500,
        easing: Easing.out(Easing.ease),
        useNativeDriver: false,
      }).start(() => {
        // Redirect after animation completes
        setTimeout(() => {
          // Navigate to cookbook drafts for remixes, otherwise to recipe detail
          if (originalRecipeId) {
            router.replace('/(tabs)/cookbook?tab=drafts');
          } else {
            router.replace('/recipe/current');
          }
        }, 300);
      });
    }
  }, [isGenerating, currentRecipe, error, router, originalRecipeId]);

  // Update display progress text and track current progress
  useEffect(() => {
    const listener = animatedProgress.addListener(({ value }) => {
      const rounded = Math.round(value);
      setDisplayProgress(rounded);
      currentProgressRef.current = value;
    });
    return () => {
      animatedProgress.removeListener(listener);
    };
  }, [animatedProgress]);


  const handleCancel = () => {
    router.back();
  };

  const handleRetry = () => {
    clearCurrentRecipe();
    router.back();
  };

  if (error) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
        <View style={[styles.container, { paddingHorizontal: 24, paddingTop: 40 }]}>
          <View style={styles.header}>
            <Text size="xl" weight="bold" style={{ color: colors.text }}>
              Generation Failed
            </Text>
            <TouchableOpacity
              onPress={handleCancel}
              style={styles.closeButton}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>

          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle-outline" size={64} color={colors.error} style={{ marginBottom: 16 }} />
            <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 8 }}>
              Oops! Something went wrong
            </Text>
            <Text size="base" style={{ color: colors.textSecondary, textAlign: 'center', marginBottom: 24 }}>
              {error}
            </Text>
            <Button
              variant="primary"
              onPress={handleRetry}
              fullWidth
            >
              Try Again
            </Button>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'bottom']}>
      {/* Full-screen background with pattern */}
      <View style={[styles.fullScreenContainer, { backgroundColor: colors.background }]}>
        {/* Animated diagonal wallpaper */}
        <Animated.Image
          source={WALLPAPER_SOURCE}
          resizeMode="repeat"
          style={[
            styles.wallpaperContainer,
            {
              opacity: 0.33,
              transform: [
                {
                  translateY: backgroundOffset.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, -200],
                  }),
                },
                {
                  translateX: backgroundOffset.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, -120],
                  }),
                },
              ],
            },
          ]}
        />

        {/* Semi-transparent overlay for contrast */}
        <View
          style={[
            styles.overlay,
            { backgroundColor: `${colors.background}88` },
          ]}
        />

        {/* Content */}
        <View style={styles.contentContainer}>
          {/* Close button */}
          <View style={[styles.header, { paddingHorizontal: 24 }]}>
            <View style={{ flex: 1 }} />
            <TouchableOpacity
              onPress={handleCancel}
              style={styles.closeButton}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>

          {/* Rotating copy */}
          <View style={styles.copyContainer}>
            {copyItems.map((item) => (
              <Animated.View
                key={item.id}
                style={[
                  styles.copyText,
                  {
                    opacity: item.opacity,
                    transform: [
                      {
                        translateY: item.position.interpolate({
                          inputRange: [-100, 0, 100],
                          outputRange: [50, 0, -50],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <Text
                  size="xl"
                  weight="bold"
                  lowercase
                  style={{
                    color: colors.text,
                    fontStyle: 'italic',
                    textAlign: 'center',
                  }}
                >
                  {item.text}
                </Text>
              </Animated.View>
            ))}
          </View>

          {/* Bottom progress bar section */}
          <View style={styles.bottomSection}>
            {/* Minimal progress bar */}
            <View style={[styles.progressBar, { backgroundColor: colors.backgroundSecondary }]}>
              <Animated.View
                style={[
                  styles.progressFill,
                  {
                    backgroundColor: colors.accentPrimary,
                    width: animatedProgress.interpolate({
                      inputRange: [0, 100],
                      outputRange: ['0%', '100%'],
                    }),
                  },
                ]}
              />
            </View>

            {/* Progress percentage text */}
            <Text
              size="sm"
              style={{
                color: colors.textSecondary,
                textAlign: 'center',
                marginTop: 8,
              }}
            >
              {displayProgress}% complete
            </Text>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fullScreenContainer: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  wallpaperContainer: {
    position: 'absolute',
    top: -100,
    left: -100,
    width: screenWidth * 1.5,
    height: screenHeight * 1.5,
  },
  patternGrid: {
    flexWrap: 'wrap',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 32,
    zIndex: 10,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentContainer: {
    flex: 1,
    zIndex: 20,
    justifyContent: 'space-between',
  },
  copyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    width: '100%',
    position: 'relative',
  },
  copyText: {
    position: 'absolute',
    left: 24,
    right: 24,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    maxWidth: screenWidth - 48,
    width: screenWidth - 48,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  bottomSection: {
    paddingHorizontal: 24,
    paddingBottom: 24,
    zIndex: 10,
  },
  progressBar: {
    width: '100%',
    height: 3,
    borderRadius: 1.5,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 1.5,
  },
});
