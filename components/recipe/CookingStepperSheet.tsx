import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Modal,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  PanGestureHandler,
  State,
  ScrollView,
  Pressable,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { recipeTokens } from '@constants/recipeTokens';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const SHEET_HEIGHT = SCREEN_HEIGHT * 0.7;
const HEADER_HEIGHT = 60;
const FOOTER_HEIGHT = 80;

interface CookingStepperSheetProps {
  visible: boolean;
  onClose: () => void;
  steps: string[];
  ingredients: string[];
  recipeTitle: string;
  initialStep?: number;
}

export const CookingStepperSheet: React.FC<CookingStepperSheetProps> = ({
  visible,
  onClose,
  steps,
  ingredients,
  recipeTitle,
  initialStep = 0,
}) => {
  const { colors } = useTheme();
  const [currentStep, setCurrentStep] = useState(initialStep);
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
  const [showIngredients, setShowIngredients] = useState(false);
  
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

  // Reset to initial step when opened
  useEffect(() => {
    if (visible) {
      setCurrentStep(initialStep);
      setCompletedSteps(new Set());
    }
  }, [visible, initialStep]);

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
    if (currentStep > 0) {
      Animated.timing(stepOpacity, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }).start(() => {
        setCurrentStep(currentStep - 1);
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
    if (currentStep < steps.length - 1) {
      Animated.timing(stepOpacity, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }).start(() => {
        setCurrentStep(currentStep + 1);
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
    const newCompleted = new Set(completedSteps);
    if (newCompleted.has(currentStep)) {
      newCompleted.delete(currentStep);
    } else {
      newCompleted.add(currentStep);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    setCompletedSteps(newCompleted);
  };

  const handleSwipeDown = () => {
    handleClose();
  };

  // Gesture handler for swipe down to dismiss
  const gestureHandler = (event: any) => {
    if (event.nativeEvent.translationY > 100 || event.nativeEvent.velocityY > 500) {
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

  const progress = ((currentStep + 1) / steps.length) * 100;
  const isCompleted = completedSteps.has(currentStep);
  const canGoBack = currentStep > 0;
  const canGoForward = currentStep < steps.length - 1;
  const allStepsCompleted = completedSteps.size === steps.length;

  // Timer detection (simple regex for "X minutes" patterns)
  const stepText = steps[currentStep] || '';
  const timerMatch = stepText.match(/(\d+)\s*(?:minutes?|mins?|m)/i);
  const suggestedTime = timerMatch ? parseInt(timerMatch[1]) : null;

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
        onHandlerStateChange={({ nativeEvent }) => {
          if (nativeEvent.state === State.END) {
            gestureHandler({ nativeEvent });
          }
        }}
      >
        <Animated.View style={[styles.sheet, sheetStyle, { backgroundColor: colors.background }]}>
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View style={styles.headerTop}>
              <View style={styles.headerLeft}>
                <Text size="lg" weight="bold" style={{ color: colors.text }}>
                  {recipeTitle}
                </Text>
                <Text size="sm" style={{ color: colors.textSecondary }}>
                  Step {currentStep + 1} of {steps.length}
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
          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            <Animated.View style={stepContentStyle}>
              {/* Step Content */}
              <View style={styles.stepContent}>
                <Text size="xl" weight="semibold" style={{ color: colors.text, marginBottom: 16 }}>
                  Step {currentStep + 1}
                </Text>
                
                <Text size="lg" style={{ color: colors.text, lineHeight: 28 }}>
                  {stepText}
                </Text>

                {/* Timer Suggestion */}
                {suggestedTime && (
                  <View style={[styles.timerSuggestion, { backgroundColor: colors.backgroundSecondary }]}>
                    <Ionicons name="time-outline" size={20} color={colors.accentPrimary} />
                    <Text size="sm" weight="medium" style={{ color: colors.accentPrimary, marginLeft: 8 }}>
                      Suggested time: {suggestedTime} minutes
                    </Text>
                  </View>
                )}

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
          <View style={[styles.footer, { borderTopColor: colors.border }]}>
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
                style={[
                  styles.navButton,
                  styles.previousButton,
                  {
                    backgroundColor: canGoBack ? colors.backgroundSecondary : colors.backgroundMuted,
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
                style={[
                  styles.navButton,
                  styles.nextButton,
                  {
                    backgroundColor: canGoForward ? colors.accentPrimary : colors.backgroundMuted,
                    opacity: canGoForward ? 1 : 0.5,
                  },
                ]}
              >
                <Text size="base" weight="medium" style={{ color: colors.background, marginRight: 4 }}>
                  {currentStep === steps.length - 1 ? 'Finish' : 'Next'}
                </Text>
                <Ionicons name="chevron-forward" size={20} color={colors.background} />
              </TouchableOpacity>
            </View>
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
                {ingredients.map((ingredient, index) => (
                  <View key={index} style={styles.ingredientItem}>
                    <Text size="base" style={{ color: colors.text }}>
                      • {ingredient}
                    </Text>
                  </View>
                ))}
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
  completionStatus: {
    marginTop: recipeTokens.spacing.xl,
  },
  completeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: recipeTokens.spacing.md,
    borderRadius: recipeTokens.radius.md,
    borderWidth: 1,
  },
  footer: {
    height: FOOTER_HEIGHT,
    paddingHorizontal: recipeTokens.spacing.lg,
    paddingVertical: recipeTokens.spacing.md,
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
    bottom: 0,
    borderTopLeftRadius: recipeTokens.radius.xl,
    borderTopRightRadius: recipeTokens.radius.xl,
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
