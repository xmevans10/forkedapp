import { useEffect, useRef, useState } from 'react';
import { View, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text, Button } from '@components/base';
import { useTheme } from '@contexts';
import { useRecipeStore, useAuthStore } from '@stores';
import { useRouter } from 'expo-router';
import { logTelemetry } from '@utils/telemetry';
import { RecipeAnalytics } from '@utils/analytics';
import Animated, {
  Easing,
  Extrapolate,
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

// Fisher-Yates shuffle algorithm
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

// Loading messages organized by generation stage
const LOADING_MESSAGES_BY_STAGE = {
  early: [
    'selecting the best ingredients',
    'choosing fresh produce',
    'collecting the produce',
    'preparing the workstation',
    'scanning the pantry',
    'consulting the spice rack',
    'sharpening the chef\'s knife',
    'organizing the mise en place',
    'checking the freshness of the herbs',
    'preheating the kitchen',
  ],
  middle: [
    'preparing ingredients',
    'seasoning to taste',
    'heating the pan',
    'bringing to a simmer',
    'sautéing the aromatics',
    'whisking the base',
    'simmering to perfection',
    'marinating for flavor',
    'browning the surface',
    'tending to the stove',
  ],
  late: [
    'testing for doneness',
    'garnishing the dish',
    'adjusting the seasoning',
    'waiting for the perfect finish',
    'letting the flavors meld together',
    'drizzling for excellence',
    'checking the temperature',
    'toasting the toppings',
    'melting to perfection',
    'refining the texture',
  ],
  final: [
    'crafting your recipe',
    'writing instructions',
    'perfecting the balance',
    'plating the masterpiece',
    'wiping the plate edges',
    'formatting the recipe card',
    'finalizing the nutritional balance',
    'ready for the first bite',
    'polishing the cutlery',
    'polishing the details',
  ],
};

/**
 * Selects messages based on current progress percentage.
 * Returns messages from eligible stages, with randomization within each stage.
 * Filters out messages that have already been used in this generation session.
 * 
 * @param progress - Current progress percentage (0-100)
 * @param usedMessages - Set of messages that have already been displayed in this generation
 * @returns Array of messages to display, shuffled within their logical order, excluding used messages
 */
function selectMessagesByProgress(progress: number, usedMessages: Set<string> = new Set()): string[] {
  const eligibleStages: string[] = [];
  const selectedMessages: string[] = [];

  // Determine eligible stages based on progress
  // Early: 0-30%
  if (progress <= 30) {
    eligibleStages.push('early');
    // Allow some overlap at transition points
    if (progress >= 25) {
      eligibleStages.push('middle');
    }
  }
  // Middle: 30-60%
  else if (progress <= 60) {
    eligibleStages.push('middle');
    // Allow overlap at transition points
    if (progress <= 35) {
      eligibleStages.push('early');
    }
    if (progress >= 55) {
      eligibleStages.push('late');
    }
  }
  // Late: 60-85%
  else if (progress <= 85) {
    eligibleStages.push('late');
    // Allow overlap at transition points
    if (progress <= 65) {
      eligibleStages.push('middle');
    }
    if (progress >= 80) {
      eligibleStages.push('final');
    }
  }
  // Final: 85-100%
  else {
    eligibleStages.push('final');
    // Allow overlap at transition point
    if (progress <= 90) {
      eligibleStages.push('late');
    }
  }

  // Collect messages from eligible stages in order, filtering out used messages
  const stageOrder = ['early', 'middle', 'late', 'final'];
  for (const stage of stageOrder) {
    if (eligibleStages.includes(stage)) {
      const stageMessages = LOADING_MESSAGES_BY_STAGE[stage as keyof typeof LOADING_MESSAGES_BY_STAGE];
      // Filter out messages that have already been used
      const unusedMessages = stageMessages.filter(msg => !usedMessages.has(msg));
      // Shuffle within stage for variety, but maintain stage order
      selectedMessages.push(...shuffleArray(unusedMessages));
    }
  }

  // If no messages selected (all used or shouldn't happen), fallback to all unused messages
  if (selectedMessages.length === 0) {
    const allMessages = [
      ...LOADING_MESSAGES_BY_STAGE.early,
      ...LOADING_MESSAGES_BY_STAGE.middle,
      ...LOADING_MESSAGES_BY_STAGE.late,
      ...LOADING_MESSAGES_BY_STAGE.final,
    ];
    const unusedAllMessages = allMessages.filter(msg => !usedMessages.has(msg));
    // If all messages have been used, reset and use all messages (shouldn't happen in practice)
    return unusedAllMessages.length > 0 ? shuffleArray(unusedAllMessages) : shuffleArray(allMessages);
  }

  return selectedMessages;
}

// Wallpaper asset provided by the user (project root)
const WALLPAPER_SOURCE = require('../715f4d0d-32c4-44e6-9217-e389e79e4040.png');

const CYCLE_DURATION_MS = 4000;
const FADE_OUT_MS = 300;
const TRANSITION_DELAY_MS = 50;
const FADE_IN_MS = 300;
const HOLD_MS = CYCLE_DURATION_MS - FADE_OUT_MS - TRANSITION_DELAY_MS - FADE_IN_MS;

const HOLD_END = HOLD_MS / CYCLE_DURATION_MS;
const FADE_OUT_END = (HOLD_MS + FADE_OUT_MS) / CYCLE_DURATION_MS;
const DELAY_END = (HOLD_MS + FADE_OUT_MS + TRANSITION_DELAY_MS) / CYCLE_DURATION_MS;

function getStageFromProgress(progress: number): number {
  if (progress <= 30) return 0;
  if (progress <= 60) return 1;
  if (progress <= 85) return 2;
  return 3;
}

export default function GeneratingScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { currentRecipe, isGenerating, error, clearCurrentRecipe, originalRecipeId } = useRecipeStore();
  const user = useAuthStore((state) => state.user);

  const progressValue = useSharedValue(0);
  const cycleProgress = useSharedValue(0);
  const backgroundProgress = useSharedValue(0);
  const swapTrigger = useSharedValue(0);

  const [displayProgress, setDisplayProgress] = useState(0);
  const [messageSet, setMessageSet] = useState<string[]>(() => selectMessagesByProgress(0));
  const [messageIndex, setMessageIndex] = useState(0);

  const messageSetRef = useRef<string[]>(messageSet);
  const messageIndexRef = useRef<number>(messageIndex);
  const pendingMessagesRef = useRef<string[] | null>(null);
  const lastProgressStageRef = useRef<number>(-1);
  const generationStartTimeRef = useRef<number | null>(null);
  const loggedMilestonesRef = useRef<Set<number>>(new Set());
  const usedMessagesRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    messageSetRef.current = messageSet;
  }, [messageSet]);

  useEffect(() => {
    messageIndexRef.current = messageIndex;
    // Track the currently displayed message as used
    const currentMessage = messageSet[messageIndex];
    if (currentMessage) {
      usedMessagesRef.current.add(currentMessage);
    }
  }, [messageIndex, messageSet]);

  function handleMessageSwap() {
    const pendingMessages = pendingMessagesRef.current;
    if (pendingMessages && pendingMessages.length > 0) {
      pendingMessagesRef.current = null;
      setMessageSet(pendingMessages);
      setMessageIndex(0);
      messageSetRef.current = pendingMessages;
      messageIndexRef.current = 0;
      // Message tracking happens in useEffect when messageIndex/messageSet changes
      return;
    }

    const currentMessages = messageSetRef.current;
    if (currentMessages.length === 0) return;

    const currentIndex = messageIndexRef.current;
    const nextIndex = (currentIndex + 1) % currentMessages.length;
    setMessageIndex(nextIndex);
    messageIndexRef.current = nextIndex;
    // Message tracking happens in useEffect when messageIndex changes
  }

  function startCatchphraseCycle() {
    cancelAnimation(cycleProgress);
    swapTrigger.value = 0;
    cycleProgress.value = DELAY_END;
    cycleProgress.value = withTiming(
      1,
      { duration: FADE_IN_MS, easing: Easing.out(Easing.ease) },
      (finished) => {
        if (!finished) return;
        cycleProgress.value = 0;
        cycleProgress.value = withRepeat(
          withTiming(1, { duration: CYCLE_DURATION_MS, easing: Easing.linear }),
          -1,
          false
        );
      }
    );
  }

  function navigateAfterComplete() {
    setTimeout(() => {
      if (originalRecipeId) {
        router.replace('/(tabs)/cookbook?tab=drafts');
        return;
      }
      router.replace('/recipe/current');
    }, 300);
  }

  // Background animation - move diagonally upward
  useEffect(() => {
    backgroundProgress.value = withRepeat(
      withTiming(1, { duration: 30000, easing: Easing.linear }),
      -1,
      false
    );

    return () => {
      cancelAnimation(backgroundProgress);
    };
  }, [backgroundProgress]);

  // Initialize animation cycle and reset copy when generation starts
  useEffect(() => {
    if (isGenerating) {
      const startTime = Date.now();
      generationStartTimeRef.current = startTime;
      loggedMilestonesRef.current.clear();
      usedMessagesRef.current.clear(); // Reset used messages for new generation

      const initialMessages = selectMessagesByProgress(0, usedMessagesRef.current);
      setMessageSet(initialMessages);
      setMessageIndex(0);
      pendingMessagesRef.current = null;
      lastProgressStageRef.current = 0;
      startCatchphraseCycle();

      // Track the first message as used
      if (initialMessages.length > 0) {
        usedMessagesRef.current.add(initialMessages[0]);
      }

      // Log generation start
      logTelemetry('generation_screen_started', {
        userId: user?.id,
        timestamp: startTime,
        isRemix: !!originalRecipeId,
      });
    } else {
      generationStartTimeRef.current = null;
      loggedMilestonesRef.current.clear();
      usedMessagesRef.current.clear();
    }
  }, [isGenerating, user?.id, originalRecipeId]);

  useEffect(() => {
    startCatchphraseCycle();
    return () => {
      cancelAnimation(cycleProgress);
    };
  }, []);

  useEffect(() => {
    return () => {
      cancelAnimation(progressValue);
    };
  }, [progressValue]);

  // Smooth progress: 0-99% while generating, then 100% on completion
  // Based on Sentry data: median ~6-7s, p95 ~23s, max ~23s
  // Duration set to 15s to reach 99% - covers p95 cases while not being too slow for typical 5-7s generations
  useEffect(() => {
    if (!isGenerating) return;
    progressValue.value = 0;
    progressValue.value = withTiming(99, { duration: 15000, easing: Easing.out(Easing.ease) });
  }, [isGenerating, progressValue]);

  // Log errors when they occur
  useEffect(() => {
    if (error) {
      const errorTime = Date.now();
      const generationDuration = generationStartTimeRef.current
        ? errorTime - generationStartTimeRef.current
        : 0;

      logTelemetry('generation_screen_error', {
        userId: user?.id,
        error_message: error,
        duration_ms: generationDuration,
        timestamp: errorTime,
        isRemix: !!originalRecipeId,
      });

      // Also log via RecipeAnalytics if available
      RecipeAnalytics.trackGeneration({
        prompt: currentRecipe?.prompt || '',
        style: undefined,
        dietary_tags: undefined,
        servings: undefined,
        user_id: user?.id,
        timestamp: errorTime,
        generation_time_ms: generationDuration,
        success: false,
        error_message: error,
      });
    }
  }, [error, user?.id, originalRecipeId, currentRecipe?.prompt]);

  // Guard: redirect if no generation is in progress and no current recipe
  useEffect(() => {
    if (!isGenerating && !currentRecipe && !error) {
      // No generation in progress, redirect to cookbook drafts
      router.replace('/(tabs)/cookbook?tab=drafts');
    }
  }, [isGenerating, currentRecipe, error, router]);

  // When generation completes, animate to 100%
  useEffect(() => {
    if (!isGenerating && currentRecipe && !error) {
      const completionTime = Date.now();
      const generationDuration = generationStartTimeRef.current
        ? completionTime - generationStartTimeRef.current
        : 0;

      // Log generation completion
      logTelemetry('generation_screen_completed', {
        userId: user?.id,
        duration_ms: generationDuration,
        timestamp: completionTime,
        recipeTitle: currentRecipe.title,
        isRemix: !!originalRecipeId,
      });

      // Also log via RecipeAnalytics if we have the data
      if (currentRecipe.prompt) {
        RecipeAnalytics.trackGeneration({
          prompt: currentRecipe.prompt,
          style: undefined,
          dietary_tags: undefined,
          servings: undefined,
          user_id: user?.id,
          timestamp: completionTime,
          generation_time_ms: generationDuration,
          success: true,
        });
      }

      progressValue.value = withTiming(
        100,
        { duration: 500, easing: Easing.out(Easing.ease) },
        (finished) => {
          if (!finished) return;
          runOnJS(navigateAfterComplete)();
        }
      );
    }
  }, [isGenerating, currentRecipe, error, progressValue, user?.id, originalRecipeId]);

  function logProgressMilestone(progress: number) {
    const milestones = [25, 50, 75, 99];
    if (milestones.includes(progress) && !loggedMilestonesRef.current.has(progress)) {
      loggedMilestonesRef.current.add(progress);
      const elapsed = generationStartTimeRef.current
        ? Date.now() - generationStartTimeRef.current
        : 0;

      logTelemetry('generation_progress_milestone', {
        userId: user?.id,
        progress,
        elapsed_ms: elapsed,
        timestamp: Date.now(),
      });
    }
  }

  useAnimatedReaction(
    () => Math.round(progressValue.value),
    (value, previous) => {
      if (value === previous) return;
      runOnJS(setDisplayProgress)(value);
      runOnJS(logProgressMilestone)(value);
    }
  );

  useEffect(() => {
    const currentStage = getStageFromProgress(displayProgress);
    if (currentStage !== lastProgressStageRef.current) {
      // Get new messages excluding already used ones
      pendingMessagesRef.current = selectMessagesByProgress(displayProgress, usedMessagesRef.current);
      lastProgressStageRef.current = currentStage;
    }
  }, [displayProgress]);

  useAnimatedReaction(
    () => cycleProgress.value,
    (current, previous) => {
      if (previous !== null && current < previous) {
        swapTrigger.value = 0;
        return;
      }
      if (swapTrigger.value === 0 && current >= FADE_OUT_END) {
        swapTrigger.value = 1;
        runOnJS(handleMessageSwap)();
      }
    }
  );

  const wallpaperAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(backgroundProgress.value, [0, 1], [0, -200]) },
      { translateX: interpolate(backgroundProgress.value, [0, 1], [0, -120]) },
    ],
  }));

  const copyAnimatedStyle = useAnimatedStyle(() => {
    const progress = cycleProgress.value;
    const opacity = interpolate(
      progress,
      [0, HOLD_END, FADE_OUT_END, DELAY_END, 1],
      [1, 1, 0, 0, 1],
      Extrapolate.CLAMP
    );

    let translateY = 0;
    if (progress <= FADE_OUT_END) {
      translateY = interpolate(progress, [0, HOLD_END, FADE_OUT_END], [0, 0, -20], Extrapolate.CLAMP);
    } else if (progress <= DELAY_END) {
      translateY = 20;
    } else {
      translateY = interpolate(progress, [DELAY_END, 1], [20, 0], Extrapolate.CLAMP);
    }

    return {
      opacity,
      transform: [{ translateY }],
    };
  });

  const progressFillStyle = useAnimatedStyle(() => ({
    width: `${Math.min(Math.max(progressValue.value, 0), 100)}%`,
  }));


  const handleCancel = () => {
    const cancelTime = Date.now();
    const generationDuration = generationStartTimeRef.current
      ? cancelTime - generationStartTimeRef.current
      : 0;

    logTelemetry('generation_screen_cancelled', {
      userId: user?.id,
      duration_ms: generationDuration,
      progress: displayProgress,
      timestamp: cancelTime,
      isRemix: !!originalRecipeId,
    });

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
            wallpaperAnimatedStyle,
            {
              opacity: 0.33,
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
          {/* Header */}
          <View style={styles.topSection}>
            <View style={[styles.header, { paddingHorizontal: 24, justifyContent: 'flex-end' }]}>
              <TouchableOpacity
                onPress={handleCancel}
                style={styles.closeButton}
                activeOpacity={0.7}
              >
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Rotating copy */}
          <View style={styles.copyContainer}>
            <Animated.View style={[styles.copyText, copyAnimatedStyle]}>
              <Text
                size="xl"
                weight="bold"
                lowercase
                style={{
                  color: colors.text,
                  fontStyle: 'italic',
                  textAlign: 'center',
                  letterSpacing: -0.5,
                }}
              >
                {messageSet[messageIndex] ?? ''}
              </Text>
            </Animated.View>
          </View>

          {/* Bottom progress bar */}
          <View style={[styles.bottomSection, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <Text
              size="xs"
              weight="bold"
              style={{
                color: colors.textSecondary,
                letterSpacing: 1,
                textTransform: 'uppercase',
                marginBottom: 8,
                paddingHorizontal: 24,
              }}
            >
              {displayProgress}% complete
            </Text>
            <View style={[styles.progressBar, { backgroundColor: `${colors.text}10` }]}>
              <Animated.View
                style={[
                  styles.progressFill,
                  {
                    backgroundColor: colors.accentPrimary,
                  },
                  progressFillStyle,
                ]}
              />
            </View>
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
  topSection: {
    width: '100%',
    zIndex: 30,
    paddingTop: 8,
  },
  bottomSection: {
    width: '100%',
    zIndex: 30,
    paddingBottom: 0,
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
  progressBar: {
    width: '100%',
    height: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
});