import { useState, useRef } from 'react';
import { View, StyleSheet, Modal, Dimensions, Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { ServingsScaler } from './ServingsScaler';
import { CookingStepperSheet } from './CookingStepperSheet';
import { RecipeModalLayout } from './RecipeModalLayout';
import { RecipeIngredientsList } from './RecipeIngredientsList';
import { RecipeStepsList } from './RecipeStepsList';
import { RecipeCommentsSection } from './RecipeCommentsSection';
import { RecipeActions } from './RecipeActions';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores';
import { GeneratedRecipe } from '@services/recipeGeneration';
import { useParallaxHeader } from '@hooks/useRecipeAnimations';
import { useRecipeModalData } from '@hooks/useRecipeModalData';
import { ensureString } from '@utils';

type TabType = 'ingredients' | 'steps' | 'comments';

interface RecipeModalProps {
  recipe: (GeneratedRecipe & { id?: string; remixes_count?: number }) | null;
  isOpen: boolean;
  onClose: () => void;
  isInCookbook?: boolean;
  onRemix?: () => void;
}

export const RecipeModal = ({ recipe, isOpen, onClose, isInCookbook = false, onRemix }: RecipeModalProps) => {
  const { colors } = useTheme();
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<TabType>('ingredients');
  const [checkedIngredients, setCheckedIngredients] = useState<Set<number>>(new Set());
  const [checkedSteps, setCheckedSteps] = useState<Set<number>>(new Set());
  const [servingsMultiplier, setServingsMultiplier] = useState(1);
  const [isStepperVisible, setIsStepperVisible] = useState(false);
  
  // Animation values
  const scrollY = useRef(new Animated.Value(0)).current;
  const { width: screenWidth } = Dimensions.get('window');
  const HEADER_HEIGHT = screenWidth * (9 / 16); // 16:9 aspect ratio
  
  // Parallax header animation
  const headerStyle = useParallaxHeader(scrollY, HEADER_HEIGHT);
  const scrollHandler = (event: any) => {
    scrollY.setValue(event.nativeEvent.contentOffset.y);
  };
  
  // Use data hook
  const {
    safeRecipe,
    ingredientTexts,
    stepTexts,
    comments,
    isLoadingComments,
    commentCount,
    remixSource,
    loadComments,
    handleCreateComment,
    handleDeleteComment,
  } = useRecipeModalData({
    recipe,
    isOpen,
    userId: user?.id,
    servingsMultiplier,
  });

  const toggleIngredient = (index: number) => {
    const newChecked = new Set(checkedIngredients);
    if (newChecked.has(index)) {
      newChecked.delete(index);
    } else {
      newChecked.add(index);
    }
    setCheckedIngredients(newChecked);
    
    // Haptic feedback
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const toggleStep = (index: number) => {
    const newChecked = new Set(checkedSteps);
    if (newChecked.has(index)) {
      newChecked.delete(index);
    } else {
      newChecked.add(index);
    }
    setCheckedSteps(newChecked);
    
    // Haptic feedback
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleServingsChange = (servings: number, multiplier: number) => {
    setServingsMultiplier(multiplier);
  };

  if (!safeRecipe) return null;

  const titleText = ensureString(safeRecipe.title, 'Untitled Recipe', 'final.title');

  return (
    <Modal
      visible={isOpen}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Parallax Header with Image */}
        <Animated.ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          onScroll={scrollHandler}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          stickyHeaderIndices={[1]} // Make tabs sticky
        >
          {/* Layout Component (Header, Tabs, Metadata, Remix Info) */}
          <RecipeModalLayout
            recipe={safeRecipe}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            onClose={onClose}
            remixSource={remixSource}
            remixesCount={safeRecipe.remixes_count}
            servingsMultiplier={servingsMultiplier}
            commentCount={commentCount}
            headerStyle={headerStyle}
            headerHeight={HEADER_HEIGHT}
          />

          {/* Actions Component (Start Cooking, Remix Button) */}
          <RecipeActions
            onRemix={onRemix}
            onStartCooking={() => setIsStepperVisible(true)}
            isInCookbook={isInCookbook}
            activeTab={activeTab}
          />

          {/* Tab Content */}
          {activeTab === 'comments' ? (
            <RecipeCommentsSection
              recipeId={recipe?.id}
              comments={comments}
              isLoading={isLoadingComments}
              currentUserId={user?.id}
              userAvatarUrl={user?.avatar_url}
              onCreate={handleCreateComment}
              onDelete={handleDeleteComment}
              onRefresh={loadComments}
            />
          ) : (
            <View style={styles.content}>
              {/* ServingsScaler for Ingredients Tab */}
              {activeTab === 'ingredients' && (
                <ServingsScaler
                  initialServings={safeRecipe.servings || 4}
                  onServingsChange={handleServingsChange}
                />
              )}

              {activeTab === 'ingredients' && (
                <RecipeIngredientsList
                  ingredients={ingredientTexts}
                  isInCookbook={isInCookbook}
                  checkedItems={checkedIngredients}
                  onToggle={toggleIngredient}
                />
              )}

              {activeTab === 'steps' && (
                <RecipeStepsList
                  steps={stepTexts}
                  isInCookbook={isInCookbook}
                  checkedItems={checkedSteps}
                  onToggle={toggleStep}
                />
              )}

              <View style={{ height: 40 }} />
            </View>
          )}
        </Animated.ScrollView>

        {/* Cooking Stepper Sheet */}
        <CookingStepperSheet
          visible={isStepperVisible}
          onClose={() => setIsStepperVisible(false)}
          steps={stepTexts}
          ingredients={ingredientTexts}
          recipeTitle={titleText}
        />
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 16,
  },
});
