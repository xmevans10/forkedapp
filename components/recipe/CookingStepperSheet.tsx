import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Modal,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  ScrollView,
  Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PanGestureHandler, State } from 'react-native-gesture-handler';
import type { PanGestureHandlerStateChangeEvent } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { Text } from '@components/base';
import { TimerCard } from './TimerCard';
import { useTheme } from '@contexts';
import { useRecipeStore } from '@stores';
import { recipeTokens } from '@constants/recipeTokens';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const SHEET_HEIGHT = SCREEN_HEIGHT * 0.7;
const HEADER_HEIGHT = 60;
const MIN_FOOTER_HEIGHT = 140;

interface CookingStepperSheetProps {
  visible: boolean;
  onClose: () => void;
  steps?: string[]; // Optional, will prefer store data
  ingredients?: string[]; // Optional, will prefer store data
  recipeTitle?: string; // Optional, will prefer store data
  recipeId?: string; // For session verification
}

export const CookingStepperSheet: React.FC<CookingStepperSheetProps> = ({
  visible,
  onClose,
  steps: propSteps,
  ingredients: propIngredients,
  recipeTitle: propRecipeTitle,
  recipeId,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [, setTick] = useState(0); // For triggering timer UI updates without tracking value

  // Store selectors
  const stepIndex = useRecipeStore((s) => s.stepIndex);
  const rawSteps = useRecipeStore((s) => s.steps);
  const recipeName = useRecipeStore((s) => s.recipeName);
  const ingredientChecklist = useRecipeStore((s) => s.ingredientChecklist);
  const sessionStatus = useRecipeStore((s) => s.sessionStatus);
  const storeRecipeId = useRecipeStore((s) => s.recipeId);

  // Timer selectors
  const currentStepId = useRecipeStore((s) => s.steps[stepIndex]?.id);
  const stepTimer = useRecipeStore((s) => currentStepId ? s.getTimersForStep(currentStepId)[0] : undefined);
  const remainingMs = useRecipeStore((s) => stepTimer ? s.getTimerRemainingMs(stepTimer.id) : 0);

  // Store actions
  const advanceStep = useRecipeStore((s) => s.advanceStep);
  const goToStep = useRecipeStore((s) => s.goToStep);
  const completeCurrentStep = useRecipeStore((s) => s.completeCurrentStep);
  const undoStep = useRecipeStore((s) => s.undoStep);
  const toggleChecklist = useRecipeStore((s) => s.toggleChecklist);
  const startTimer = useRecipeStore((s) => s.startTimer);
  const pauseTimer = useRecipeStore((s) => s.pauseTimer);
  const resumeTimer = useRecipeStore((s) => s.resumeTimer);
  const resetTimer = useRecipeStore((s) => s.resetTimer);
  const updateStepStatus = useRecipeStore((s) => s.updateStepStatus);
  const markSessionCompleted = useRecipeStore((s) => s.markSessionCompleted);

  // Use store data when available, fall back to props
  const fallbackSteps = (propSteps || []).map((text, index) => ({
    id: `fallback_step_${index}`,
    text,
    status: 'pending' as const,
  }));
  const checklistSteps = rawSteps && rawSteps.length > 0 ? rawSteps : fallbackSteps;
  const displaySteps = checklistSteps.map((step) => step.text);
  const displayRecipeTitle = recipeName || propRecipeTitle || 'Recipe';
  const displayIngredients = (propIngredients && propIngredients.length > 0)
    ? propIngredients
    : Object.keys(ingredientChecklist);
  
  // Animation values
  const translateY = useRef(new Animated.Value(SHEET_HEIGHT)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const stepOpacity = useRef(new Animated.Value(1)).current;
  
  const gestureRef = useRef<PanGestureHandler>(null);

  // Show/hide animations
  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: true,
          tension: 300,
          friction: 20,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.spring(translateY, {
          toValue: SHEET_HEIGHT,
          useNativeDriver: true,
          tension: 300,
          friction: 20,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, translateY, opacity]);

  // Session validation - close if session doesn't match
  useEffect(() => {
    if (visible && recipeId && sessionStatus === 'active' && storeRecipeId !== recipeId) {
      console.error('CookingStepperSheet: Session recipe ID mismatch, closing');
      onClose();
    }
  }, [visible, recipeId, sessionStatus, storeRecipeId, onClose]);

  // Timer countdown updates - trigger UI re-render every second when timer is running
  useEffect(() => {
    if (!stepTimer || stepTimer.status !== 'running') return;

    const interval = setInterval(() => {
      setTick(prev => prev + 1); // Force re-render to update remaining time display
    }, 1000);

    return () => clearInterval(interval);
  }, [stepTimer?.status, stepTimer?.id]);

  const handleClose = () => {
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: SHEET_HEIGHT,
        useNativeDriver: true,
        tension: 300,
        friction: 20,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onClose();
    });
  };

  const handlePrevious = () => {
    if (stepIndex > 0) {
      Animated.timing(stepOpacity, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }).start(() => {
        goToStep(stepIndex - 1);
        Animated.timing(stepOpacity, {
          toValue: 1,
          duration: 150,
          useNativeDriver: true,
        }).start();
      });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const handleNext = () => {
    if (stepIndex < displaySteps.length - 1) {
      Animated.timing(stepOpacity, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }).start(() => {
        advanceStep();
        Animated.timing(stepOpacity, {
          toValue: 1,
          duration: 150,
          useNativeDriver: true,
        }).start();
      });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const handleCompleteStep = () => {
    if (currentStepData) {
      if (currentStepData.status === 'done') {
        undoStep();
      } else {
        completeCurrentStep();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    }
  };

  // Timer action handlers
  const handleStartTimer = () => {
    if (currentStepId && suggestedTime) {
      const timerId = `timer_${currentStepId}`;
      const durationMs = suggestedTime * 60 * 1000; // Convert minutes to milliseconds
      startTimer(timerId, currentStepId, `Step ${stepIndex + 1}`, durationMs);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const handlePauseTimer = () => {
    if (stepTimer) {
      pauseTimer(stepTimer.id);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const handleResumeTimer = () => {
    if (stepTimer) {
      // Resume using dedicated resume action (preserves initialDurationMs)
      resumeTimer(stepTimer.id);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const handleResetTimer = () => {
    if (stepTimer) {
      resetTimer(stepTimer.id);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };


  const handleRecipeComplete = () => {
    console.log('[CookingMode] Finish cooking pressed', {
      recipeId: storeRecipeId,
      completedSteps: allCompletedSteps,
      totalSteps: displaySteps.length,
    });
    markSessionCompleted({ completionNote: undefined });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    handleClose();
  };

  // Gesture handler for swipe down to dismiss
  const gestureHandler = (nativeEvent: PanGestureHandlerStateChangeEvent['nativeEvent']) => {
    if (nativeEvent.translationY > 100 || nativeEvent.velocityY > 500) {
      handleClose();
    }
  };

  // Animated styles
  const sheetStyle = {
    transform: [{ translateY }],
  };

  const backdropStyle = {
    opacity,
  };

  const stepContentStyle = {
    opacity: stepOpacity,
  };

  const footerBottomPadding = recipeTokens.spacing.md + insets.bottom;

  // Derive completion status from store
  const currentStepData = rawSteps[stepIndex];
  const isCompleted = currentStepData?.status === 'done';
  const allCompletedSteps = rawSteps.filter(step => step.status === 'done').length;

  const progress = ((stepIndex + 1) / displaySteps.length) * 100;
  const canGoBack = stepIndex > 0;
  const canGoForward = stepIndex < displaySteps.length - 1;
  const allStepsCompleted = allCompletedSteps === displaySteps.length;

  // Log footer state when stepper becomes visible
  useEffect(() => {
    if (visible && sessionStatus === 'active') {
      console.log('[CookingMode] Stepper visible', {
        recipeId: storeRecipeId,
        recipeTitle: displayRecipeTitle,
        currentStep: stepIndex + 1,
        totalSteps: displaySteps.length,
        propRecipeId: recipeId,
        sessionStatus,
      });

      // Log footer state when stepper becomes visible
      console.log('[CookingMode] Footer state', {
        allStepsCompleted,
        stepIndex,
        displayStepsLength: displaySteps.length,
        footerBottomPadding,
      });
    }
  }, [visible, sessionStatus, storeRecipeId, displayRecipeTitle, stepIndex, displaySteps.length, recipeId, allStepsCompleted, footerBottomPadding]);

  // Timer detection (simple regex for "X minutes" patterns)
  const stepText = displaySteps && Array.isArray(displaySteps) && stepIndex >= 0 && stepIndex < displaySteps.length && typeof displaySteps[stepIndex] === 'string' ? displaySteps[stepIndex] : '';
  const timerMatch = stepText && typeof stepText === 'string' ? stepText.match(/(\d+)\s*(?:minutes?|mins?|m)/i) : null;
  const suggestedTime = timerMatch ? parseInt(timerMatch[1]) : null;

  if (!visible || sessionStatus !== 'active') {
    console.log('[CookingMode] CookingStepperSheet not rendering', {
      visible,
      sessionStatus,
      storeRecipeId,
      propRecipeId: recipeId,
    });
    return null;
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      {/* Backdrop */}
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <BlurView intensity={20} style={StyleSheet.absoluteFill} />
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={handleClose}
        />
      </Animated.View>

      {/* Sheet */}
      <PanGestureHandler
        ref={gestureRef}
        onHandlerStateChange={({ nativeEvent }: PanGestureHandlerStateChangeEvent) => {
          if (nativeEvent.state === State.END) {
            gestureHandler(nativeEvent);
          }
        }}
      >
        <Animated.View style={[styles.sheet, sheetStyle, { backgroundColor: colors.background }]}>
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View style={styles.headerTop}>
              <View style={styles.headerLeft}>
                <Text size="lg" weight="bold" style={{ color: colors.text }}>
                  {displayRecipeTitle}
                </Text>
                <Text size="sm" style={{ color: colors.textSecondary }}>
                  Step {stepIndex + 1} of {displaySteps.length}
                </Text>
              </View>
              <TouchableOpacity
                onPress={handleClose}
                style={[styles.closeButton, { backgroundColor: colors.backgroundSecondary }]}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={20} color={colors.text} />
              </TouchableOpacity>
            </View>
            
            {/* Progress Bar */}
            <View style={[styles.progressContainer, { backgroundColor: colors.backgroundSecondary }]}>
              <View
                style={[
                  styles.progressBar,
                  { backgroundColor: colors.accentPrimary, width: `${progress}%` },
                ]}
              />
            </View>
          </View>

          {/* Body */}
          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={false}
          >
            <Animated.View style={stepContentStyle}>
              {/* Step Content */}
              <View style={styles.stepContent}>
                <Text size="xl" weight="semibold" style={{ color: colors.text, marginBottom: 16 }}>
                  Step {stepIndex + 1}
                </Text>
                
                <Text size="lg" style={{ color: colors.text, lineHeight: 28 }}>
                  {stepText}
                </Text>

                {/* Timer Section */}
                {stepTimer ? (
                  <TimerCard
                    timer={stepTimer}
                    remainingMs={remainingMs}
                    onStart={handleStartTimer}
                    onPause={handlePauseTimer}
                    onResume={handleResumeTimer}
                    onReset={handleResetTimer}
                  />
                ) : suggestedTime ? (
                  <TouchableOpacity
                    onPress={handleStartTimer}
                    style={[styles.startTimerButton, { backgroundColor: colors.accentPrimary }]}
                    accessibilityLabel={`Start ${suggestedTime} minute timer`}
                    accessibilityHint="Start a cooking timer for this step"
                  >
                    <Ionicons name="time-outline" size={20} color={colors.background} />
                    <Text size="base" weight="medium" style={{ color: colors.background, marginLeft: 8 }}>
                      Start {suggestedTime} min timer
                    </Text>
                  </TouchableOpacity>
                ) : null}

                {/* Completion Status */}
                <View style={styles.completionStatus}>
                  <TouchableOpacity
                    onPress={handleCompleteStep}
                    style={[
                      styles.completeButton,
                      {
                        backgroundColor: isCompleted ? colors.accentPrimary : colors.backgroundSecondary,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Ionicons
                      name={isCompleted ? 'checkmark-circle' : 'checkmark-circle-outline'}
                      size={24}
                      color={isCompleted ? colors.background : colors.text}
                    />
                    <Text
                      size="base"
                      weight="medium"
                      style={{
                        color: isCompleted ? colors.background : colors.text,
                        marginLeft: 8,
                      }}
                    >
                      {isCompleted ? 'Completed' : 'Mark Complete'}
                    </Text>
                  </TouchableOpacity>

                </View>
              </View>
            </Animated.View>
          </ScrollView>

          {/* Footer */}
          <View
            style={[styles.footer, {
              borderTopColor: colors.border,
              paddingBottom: footerBottomPadding,
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              zIndex: 10, // Ensure footer is above ingredients overlay
            }]}
          >
            <View style={styles.footerTop}>
              <TouchableOpacity
                onPress={() => setShowIngredients(!showIngredients)}
                style={[
                  styles.ingredientsToggle,
                  { backgroundColor: showIngredients ? colors.accentPrimary : colors.backgroundSecondary },
                ]}
              >
                <Ionicons
                  name="list-outline"
                  size={18}
                  color={showIngredients ? colors.background : colors.text}
                />
                <Text
                  size="sm"
                  weight="medium"
                  style={{
                    color: showIngredients ? colors.background : colors.text,
                    marginLeft: 6,
                  }}
                >
                  Ingredients
                </Text>
              </TouchableOpacity>

              {allStepsCompleted && (
                <View style={styles.completionBadge}>
                  <Ionicons name="trophy" size={16} color={colors.accentPrimary} />
                  <Text size="sm" weight="semibold" style={{ color: colors.accentPrimary, marginLeft: 4 }}>
                    Recipe Complete! 🎉
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.navigation}>
              <TouchableOpacity
                onPress={handlePrevious}
                disabled={!canGoBack}
                testID="cooking-stepper-previous-button"
                style={[
                  styles.navButton,
                  styles.previousButton,
                  {
                    backgroundColor: colors.backgroundSecondary,
                    opacity: canGoBack ? 1 : 0.5,
                  },
                ]}
              >
                <Ionicons name="chevron-back" size={20} color={colors.text} />
                <Text size="base" weight="medium" style={{ color: colors.text, marginLeft: 4 }}>
                  Previous
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleNext}
                disabled={!canGoForward}
                testID="cooking-stepper-next-button"
                style={[
                  styles.navButton,
                  styles.nextButton,
                  {
                    backgroundColor: canGoForward ? colors.accentPrimary : colors.backgroundSecondary,
                    opacity: canGoForward ? 1 : 0.5,
                  },
                ]}
              >
                <Text size="base" weight="medium" style={{ color: colors.background, marginRight: 4 }}>
                  {stepIndex === displaySteps.length - 1 ? 'Finish' : 'Next'}
                </Text>
                <Ionicons name="chevron-forward" size={20} color={colors.background} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              onPress={handleRecipeComplete}
              style={[styles.finishedCookingButton, { backgroundColor: colors.accentPrimary }]}
              testID="finished-cooking-button"
              accessibilityRole="button"
              accessibilityLabel="finished cooking"
              accessibilityHint="closes cooking mode and records completion"
            >
              <Ionicons name="restaurant" size={20} color={colors.background} />
              <Text size="base" weight="semibold" style={{ color: colors.background, marginLeft: 8 }}>
                finished cooking
              </Text>
            </TouchableOpacity>
          </View>

          {/* Ingredients Overlay */}
          {showIngredients && (
            <View style={[styles.ingredientsOverlay, { backgroundColor: colors.background }]}>
              <View style={[styles.ingredientsHeader, { borderBottomColor: colors.border }]}>
                <Text size="lg" weight="semibold" style={{ color: colors.text }}>
                  Ingredients
                </Text>
                <TouchableOpacity
                  onPress={() => setShowIngredients(false)}
                  style={styles.ingredientsClose}
                >
                  <Ionicons name="close" size={20} color={colors.text} />
                </TouchableOpacity>
              </View>
              <ScrollView style={styles.ingredientsList}>
                {displayIngredients.map((ingredient, index) => {
                  // Use ingredient text as key for checklist
                  const ingredientKey = ingredient;
                  const isChecked = ingredientChecklist[ingredientKey] || false;

                  return (
                    <TouchableOpacity
                      key={index}
                      style={styles.ingredientItem}
                      onPress={() => toggleChecklist('ingredient', ingredientKey)}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name={isChecked ? 'checkbox' : 'square-outline'}
                        size={20}
                        color={isChecked ? colors.accentPrimary : colors.textSecondary}
                        style={{ marginRight: 12 }}
                      />
                      <Text
                        size="base"
                        style={{
                          color: isChecked ? colors.textSecondary : colors.text,
                          textDecorationLine: isChecked ? 'line-through' : 'none',
                          flex: 1,
                        }}
                      >
                        {ingredient}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </Animated.View>
      </PanGestureHandler>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
  },
  sheet: {
    height: SHEET_HEIGHT,
    borderTopLeftRadius: recipeTokens.radius.xl,
    borderTopRightRadius: recipeTokens.radius.xl,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 16,
  },
  header: {
    height: HEADER_HEIGHT,
    paddingHorizontal: recipeTokens.spacing.lg,
    paddingTop: recipeTokens.spacing.md,
    borderBottomWidth: 1,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: recipeTokens.spacing.sm,
  },
  headerLeft: {
    flex: 1,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressContainer: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 2,
  },
  body: {
    flex: 1,
    paddingHorizontal: recipeTokens.spacing.lg,
    paddingBottom: MIN_FOOTER_HEIGHT + recipeTokens.spacing.md, // Account for absolute positioned footer
  },
  bodyContent: {
    paddingBottom: recipeTokens.spacing.xl,
  },
  stepContent: {
    paddingVertical: recipeTokens.spacing.lg,
  },
  timerSuggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: recipeTokens.spacing.sm,
    borderRadius: recipeTokens.radius.sm,
    marginTop: recipeTokens.spacing.md,
  },
  startTimerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: recipeTokens.spacing.md,
    borderRadius: recipeTokens.radius.md,
    marginTop: recipeTokens.spacing.md,
  },
  completionStatus: {
    marginTop: recipeTokens.spacing.xl,
    gap: recipeTokens.spacing.md,
  },
  completeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: recipeTokens.spacing.md,
    borderRadius: recipeTokens.radius.md,
    borderWidth: 1,
  },
  footer: {
    minHeight: MIN_FOOTER_HEIGHT,
    paddingHorizontal: recipeTokens.spacing.lg,
    paddingTop: recipeTokens.spacing.md,
    borderTopWidth: 1,
  },
  footerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: recipeTokens.spacing.sm,
  },
  ingredientsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: recipeTokens.spacing.sm,
    paddingVertical: recipeTokens.spacing.xs,
    borderRadius: recipeTokens.radius.sm,
  },
  finishedCookingButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: recipeTokens.spacing.md,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: recipeTokens.radius.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  completionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  navigation: {
    flexDirection: 'row',
    gap: recipeTokens.spacing.sm,
  },
  navButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: recipeTokens.spacing.sm,
    paddingHorizontal: recipeTokens.spacing.md,
    borderRadius: recipeTokens.radius.md,
  },
  previousButton: {
    flex: 0.4,
  },
  nextButton: {
    flex: 0.6,
  },
  ingredientsOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: MIN_FOOTER_HEIGHT,
    borderTopLeftRadius: recipeTokens.radius.xl,
    borderTopRightRadius: recipeTokens.radius.xl,
    zIndex: 5, // Below footer
  },
  ingredientsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: recipeTokens.spacing.lg,
    paddingVertical: recipeTokens.spacing.md,
    borderBottomWidth: 1,
  },
  ingredientsClose: {
    padding: 4,
  },
  ingredientsList: {
    flex: 1,
    paddingHorizontal: recipeTokens.spacing.lg,
  },
  ingredientItem: {
    paddingVertical: recipeTokens.spacing.sm,
  },
});
