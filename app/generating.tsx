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
  const { currentRecipe, isGenerating, generationProgress, generationStep, error, clearCurrentRecipe, imageSkipped, imageSkipReason, imageRetryTime } = useRecipeStore();
  
  // Animation refs
  const backgroundOffset = useRef(new Animated.Value(0)).current;
  const [copyItems, setCopyItems] = useState<CopyItem[]>([]);
  const copyIndexRef = useRef(0);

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
        duration: 20000,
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

  // Auto-redirect when generation is complete
  useEffect(() => {
    if (!isGenerating && currentRecipe && !error) {
      router.replace('/recipe/current');
    }
  }, [isGenerating, currentRecipe, error, router]);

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
          resizeMode="cover"
          style={[
            styles.wallpaperContainer,
            {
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

          {/* Spacer */}
          <View style={{ flex: 1 }} />

          {/* Bottom progress bar section */}
          <View style={styles.bottomSection}>
            {/* Minimal progress bar */}
            <View style={[styles.progressBar, { backgroundColor: colors.backgroundSecondary }]}>
              <Animated.View
                style={[
                  styles.progressFill,
                  {
                    backgroundColor: colors.accentPrimary,
                    width: `${generationProgress}%`,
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
              {generationProgress}% complete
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
    width: screenWidth + 300,
    height: screenHeight + 300,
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
    height: 80,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  copyText: {
    position: 'absolute',
    textAlign: 'center',
    maxWidth: screenWidth - 48,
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
