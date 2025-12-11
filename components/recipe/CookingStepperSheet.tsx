import React, { useState } from 'react';
import {
  View,
  Modal,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text, BannerNotification } from '@components/base';
import { useTheme } from '@contexts';
import { useRecipeStore } from '@stores';
import { isValidUUID, formatIngredientDisplay } from '@utils';
import { RecipeReviewModal } from './RecipeReviewModal';
import * as Haptics from 'expo-haptics';

interface CookingStepperSheetProps {
  visible: boolean;
  onClose: () => void;
  steps?: any[]; // Optional, will prefer store data
  ingredients?: (string | any)[]; // Optional, will prefer store data
  recipeTitle?: string; // Optional, will prefer store data
  recipeId?: string; // For session verification
  onFinishedCooking?: () => void;
}

type TabType = 'ingredients' | 'steps';

export const CookingStepperSheet: React.FC<CookingStepperSheetProps> = ({
  visible,
  onClose,
  steps: propSteps,
  ingredients: propIngredients,
  recipeTitle: propRecipeTitle,
  onFinishedCooking,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<TabType>('ingredients');
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showCongratsBanner, setShowCongratsBanner] = useState(false);

  // Store selectors
  const rawSteps = useRecipeStore((s) => s.steps);
  const recipeName = useRecipeStore((s) => s.recipeName);
  const recipeDbId = useRecipeStore((s) => s.recipeDbId);
  const ingredientChecklist = useRecipeStore((s) => s.ingredientChecklist);
  const sessionStatus = useRecipeStore((s) => s.sessionStatus);

  const canSubmitReview = Boolean(recipeDbId && isValidUUID(recipeDbId));

  // Store actions

  // Store actions
  const toggleChecklist = useRecipeStore((s) => s.toggleChecklist);
  const markSessionCompleted = useRecipeStore((s) => s.markSessionCompleted);
  const updateStepStatus = useRecipeStore((s) => s.updateStepStatus);

  // Use store data when available, fall back to props
  const fallbackSteps = (propSteps || []).map((text, index) => ({
    id: `fallback_step_${index}`,
    text: typeof text === 'string' ? text : text?.instruction || 'Step',
    status: 'pending' as const,
  }));

  const displaySteps = rawSteps && rawSteps.length > 0 ? rawSteps : fallbackSteps;
  const displayRecipeTitle = recipeName || propRecipeTitle || 'Recipe';
  const displayIngredients = (propIngredients && propIngredients.length > 0)
    ? propIngredients.map(i => typeof i === 'string' ? i : formatIngredientDisplay(i))
    : Object.keys(ingredientChecklist);

  const handleClose = () => {
    onClose();
  };

  const completeSession = () => {
    markSessionCompleted({ completionNote: undefined });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setShowCongratsBanner(true);
    handleClose();
    onFinishedCooking?.();
  };

  const handleFinishCooking = () => {
    if (canSubmitReview) {
      setShowReviewModal(true);
    } else {
      completeSession();
    }
  };

  const handleReviewSubmitted = () => {
    completeSession();
  };

  const handleReviewSkipped = () => {
    completeSession();
  };

  const handleToggleIngredient = (ingredient: string) => {
    toggleChecklist('ingredient', ingredient);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleToggleStep = (stepId: string, currentStatus: string) => {
    const newStatus = currentStatus === 'done' ? 'pending' : 'done';
    updateStepStatus(stepId, newStatus);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  if (!visible) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text size="lg" weight="semibold" style={{ color: colors.text, flex: 1, textAlign: 'center' }} numberOfLines={1}>
            {displayRecipeTitle}
          </Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Tabs */}
        <View style={[styles.tabs, { borderBottomColor: colors.border }]}>
          <TouchableOpacity
            style={styles.tab}
            onPress={() => setActiveTab('ingredients')}
            activeOpacity={0.7}
          >
            <View style={[
              styles.tabContent,
              activeTab === 'ingredients' && { borderBottomColor: colors.accentPrimary, borderBottomWidth: 2 }
            ]}>
              <Text size="base" weight={activeTab === 'ingredients' ? 'bold' : 'regular'} style={{ color: activeTab === 'ingredients' ? colors.text : colors.textSecondary }}>
                Ingredients
              </Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.tab}
            onPress={() => setActiveTab('steps')}
            activeOpacity={0.7}
          >
            <View style={[
              styles.tabContent,
              activeTab === 'steps' && { borderBottomColor: colors.accentPrimary, borderBottomWidth: 2 }
            ]}>
              <Text size="base" weight={activeTab === 'steps' ? 'bold' : 'regular'} style={{ color: activeTab === 'steps' ? colors.text : colors.textSecondary }}>
                Steps
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Content */}
        <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent}>
          {activeTab === 'ingredients' ? (
            <View>
              {displayIngredients.map((ingredient, index) => {
                const isChecked = ingredientChecklist[ingredient] || false;
                return (
                  <TouchableOpacity
                    key={index}
                    style={styles.itemRow}
                    onPress={() => handleToggleIngredient(ingredient)}
                    activeOpacity={0.7}
                  >
                    <Ionicons
                      name={isChecked ? "checkbox" : "square-outline"}
                      size={24}
                      color={isChecked ? colors.accentPrimary : colors.textSecondary}
                      style={styles.checkbox}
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
            </View>
          ) : (
            <View>
              {displaySteps.map((step, index) => {
                const isCompleted = step.status === 'done';
                return (
                  <TouchableOpacity
                    key={step.id}
                    style={styles.itemRow}
                    onPress={() => handleToggleStep(step.id, step.status)}
                    activeOpacity={0.7}
                  >
                    <Ionicons
                      name={isCompleted ? "checkbox" : "square-outline"}
                      size={24}
                      color={isCompleted ? colors.accentPrimary : colors.textSecondary}
                      style={styles.checkbox}
                    />
                    <View style={{ flex: 1 }}>
                      <Text size="sm" weight="medium" style={{ color: colors.textSecondary, marginBottom: 4 }}>
                        Step {index + 1}
                      </Text>
                      <Text
                        size="base"
                        style={{
                          color: isCompleted ? colors.textSecondary : colors.text,
                          textDecorationLine: isCompleted ? 'line-through' : 'none',
                        }}
                      >
                        {step.text}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </ScrollView>

        {/* Footer */}
        <View style={[styles.footer, { borderTopColor: colors.border, paddingBottom: insets.bottom + 16 }]}>
          <TouchableOpacity
            onPress={handleFinishCooking}
            style={[styles.finishButton, { backgroundColor: colors.accentPrimary }]}
          >
            <Text size="base" weight="semibold" style={{ color: '#FFFFFF' }}>
              Finish Cooking
            </Text>
          </TouchableOpacity>
        </View>

        {/* Review Modal */}
        {canSubmitReview && (
          <RecipeReviewModal
            visible={showReviewModal}
            onClose={() => setShowReviewModal(false)}
            recipeId={recipeDbId || ''}
            recipeTitle={recipeName || propRecipeTitle}
            onReviewSubmitted={handleReviewSubmitted}
            onSkip={handleReviewSkipped}
          />
        )}

        {/* Congratulations Banner */}
        <BannerNotification
          visible={showCongratsBanner}
          message="🎉 Great job! Recipe completed!"
          type="success"
          duration={4000}
          onDismiss={() => setShowCongratsBanner(false)}
        />
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  closeButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
  },
  tabContent: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 0, // Base state
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
  },
  checkbox: {
    marginRight: 12,
    marginTop: 2,
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
  },
  finishButton: {
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
