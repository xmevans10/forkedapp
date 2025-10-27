import { useEffect, useRef } from 'react';
import { View, TouchableOpacity, StyleSheet, Animated, Easing } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { Text, Button } from '@components/base';
import { useTheme } from '@contexts';
import { useRecipeStore } from '@stores';
import { useRouter } from 'expo-router';

export default function GeneratingScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { currentRecipe, isGenerating, generationProgress, generationStep, error, clearCurrentRecipe, imageSkipped, imageSkipReason, imageRetryTime } = useRecipeStore();
  
  // Animation refs
  const chefHatRotation = useRef(new Animated.Value(0)).current;
  const progressBarAnimation = useRef(new Animated.Value(0)).current;
  const pulseAnimation = useRef(new Animated.Value(1)).current;

  // Start animations
  useEffect(() => {
    // Chef hat rotation animation
    const chefHatRotationAnimation = Animated.loop(
      Animated.timing(chefHatRotation, {
        toValue: 1,
        duration: 3000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    // Pulse animation
    const pulseAnimationLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnimation, {
          toValue: 1.1,
          duration: 1000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnimation, {
          toValue: 1,
          duration: 1000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    chefHatRotationAnimation.start();
    pulseAnimationLoop.start();

    return () => {
      chefHatRotationAnimation.stop();
      pulseAnimationLoop.stop();
    };
  }, []);

  // Update progress bar animation
  useEffect(() => {
    Animated.timing(progressBarAnimation, {
      toValue: generationProgress / 100,
      duration: 500,
      easing: Easing.out(Easing.ease),
      useNativeDriver: false,
    }).start();
  }, [generationProgress]);

  // Auto-redirect when generation is complete
  useEffect(() => {
    if (!isGenerating && currentRecipe && !error) {
      // Recipe generation completed successfully, navigate to recipe detail
      router.replace('/recipe/current');
    }
  }, [isGenerating, currentRecipe, error, router]);

  const handleCancel = () => {
    router.back();
  };

  const handleRetry = () => {
    // Clear error and go back to create screen to retry
    clearCurrentRecipe();
    router.back();
  };

  if (error) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
        <View style={[styles.container, { paddingHorizontal: 24, paddingTop: 40 }]}>
          {/* Header */}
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

          {/* Error Content */}
          <View style={styles.errorContainer}>
            <MaterialCommunityIcons name="chef-hat" size={64} color={colors.error} style={{ marginBottom: 16 }} />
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
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[styles.container, { paddingHorizontal: 24, paddingTop: 40 }]}>
        {/* Header */}
        <View style={styles.header}>
          <Text size="xl" weight="bold" style={{ color: colors.text }}>
            Generating Recipe
          </Text>
          <TouchableOpacity
            onPress={handleCancel}
            style={styles.closeButton}
            activeOpacity={0.7}
          >
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* Loading Content */}
        <View style={styles.loadingContainer}>
          {/* Animated Chef Hat */}
          <Animated.View
            style={{
              transform: [
                {
                  rotate: chefHatRotation.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', '360deg'],
                  }),
                },
                { scale: pulseAnimation },
              ],
              marginBottom: 24,
            }}
          >
            <MaterialCommunityIcons name="chef-hat" size={80} color={colors.accentPrimary} />
          </Animated.View>

          <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 8 }}>
            Creating your recipe...
          </Text>

          <Text size="base" style={{ color: colors.textSecondary, textAlign: 'center', marginBottom: 32 }}>
            {generationStep}
          </Text>

          {/* Animated Progress Bar */}
          <View style={[styles.progressBar, { backgroundColor: colors.backgroundSecondary }]}>
            <Animated.View
              style={[
                styles.progressFill,
                {
                  backgroundColor: colors.accentPrimary,
                  width: progressBarAnimation.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0%', '100%'],
                  }),
                },
              ]}
            />
          </View>

          <Text size="sm" style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 8 }}>
            {generationProgress}% complete
          </Text>

          {/* Tips */}
          <View style={styles.tipsContainer}>
            <Text size="sm" weight="medium" style={{ color: colors.textSecondary, marginBottom: 12 }}>
              While you wait, here's what we're doing:
            </Text>

            <View style={styles.tipItem}>
              <Text size="sm" style={{ color: colors.textSecondary }}>
                • Analyzing your recipe request and preferences
              </Text>
            </View>

            <View style={styles.tipItem}>
              <Text size="sm" style={{ color: colors.textSecondary }}>
                • Crafting a detailed recipe with ingredients and steps using Gemini
              </Text>
            </View>

            <View style={styles.tipItem}>
              <Text size="sm" style={{ color: colors.textSecondary }}>
                • Building custom infographic layout from your recipe
              </Text>
            </View>

            <View style={styles.tipItem}>
              <Text size="sm" style={{ color: colors.textSecondary }}>
                • Generating beautiful recipe infographic with Gemini 2.5 Image
              </Text>
            </View>
          </View>

          {/* Image Skip Notice */}
          {imageSkipped && (
            <View style={[styles.tipsContainer, { marginTop: 20, backgroundColor: colors.backgroundSecondary, padding: 16, borderRadius: 12 }]}>
              <Text size="sm" weight="medium" style={{ color: colors.textSecondary, marginBottom: 8 }}>
                📸 Image Generation Notice
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary }}>
                {imageSkipReason === 'quota-cooldown' && imageRetryTime ? (
                  `Image generation temporarily unavailable. Will retry in ${Math.ceil((imageRetryTime - Date.now()) / 60000)} minutes.`
                ) : imageSkipReason === 'manually-disabled' ? (
                  'Image generation is currently disabled.'
                ) : (
                  'Image generation temporarily unavailable - your recipe will still be created!'
                )}
              </Text>
            </View>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 32,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  progressBar: {
    width: '100%',
    height: 6,
    borderRadius: 3,
    marginBottom: 16,
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  tipsContainer: {
    marginTop: 40,
    alignSelf: 'stretch',
  },
  tipItem: {
    marginBottom: 8,
  },
});
