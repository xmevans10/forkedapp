import { useState, useEffect } from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet, Modal, Animated, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text, Chip } from '@components/base';
import { CommentList } from './CommentList';
import { CommentInput } from './CommentInput';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores';
import { GeneratedRecipe } from '@services/recipeGeneration';
import { getRecipeComments, createComment, deleteComment } from '@services/comments';
import type { CommentWithAuthor } from '@/types/database';
import { validateRecipe, safeArray, logTelemetry, formatIngredientDisplay } from '@utils';

type TabType = 'ingredients' | 'steps' | 'comments';

interface RecipeModalProps {
  recipe: (GeneratedRecipe & { id?: string; remixes_count?: number }) | null;
  isOpen: boolean;
  onClose: () => void;
  isInCookbook?: boolean; // Show checkboxes only if in cookbook
  onRemix?: () => void; // Callback to open remix modal
}

export const RecipeModal = ({ recipe, isOpen, onClose, isInCookbook = false, onRemix }: RecipeModalProps) => {
  const { colors } = useTheme();
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<TabType>('ingredients');
  const [checkedIngredients, setCheckedIngredients] = useState<Set<number>>(new Set());
  const [checkedSteps, setCheckedSteps] = useState<Set<number>>(new Set());
  
  // Comments state
  const [comments, setComments] = useState<CommentWithAuthor[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [commentCount, setCommentCount] = useState(0);
  
  // Remix info state
  const [remixSource, setRemixSource] = useState<any>(null);
  const [isLoadingRemixInfo, setIsLoadingRemixInfo] = useState(false);

  const toggleIngredient = (index: number) => {
    const newChecked = new Set(checkedIngredients);
    if (newChecked.has(index)) {
      newChecked.delete(index);
    } else {
      newChecked.add(index);
    }
    setCheckedIngredients(newChecked);
  };

  const toggleStep = (index: number) => {
    const newChecked = new Set(checkedSteps);
    if (newChecked.has(index)) {
      newChecked.delete(index);
    } else {
      newChecked.add(index);
    }
    setCheckedSteps(newChecked);
  };

  // Validate recipe data when modal opens (Phase 3: Enhanced with reason codes)
  useEffect(() => {
    if (isOpen && recipe) {
      const validation = validateRecipe(recipe);
      if (!validation.valid) {
        console.warn('[RecipeModal] Malformed recipe:', {
          reasonCode: validation.reasonCode,
          errors: validation.errors,
        });
        
        // Log telemetry with reason code for better diagnostics
        logTelemetry('malformed_recipe_displayed', { 
          recipe_id: recipe.id, 
          reasonCode: validation.reasonCode,
          errors: validation.errors,
          timestamp: Date.now(),
        });
        
        // Show non-blocking toast with reason-specific message
        const message = validation.reasonCode === 'empty_title' 
          ? 'Recipe title is missing or empty.' 
          : validation.reasonCode === 'invalid_ingredients'
          ? 'Some ingredients may be incomplete.'
          : validation.reasonCode === 'invalid_steps'
          ? 'Some steps may be incomplete.'
          : 'Some recipe details may be incomplete.';
        
        Alert.alert('Recipe Data Issue', message);
      }
    }
  }, [isOpen, recipe]);

  // Load comments when modal opens and recipe has an ID
  useEffect(() => {
    if (isOpen && recipe?.id) {
      loadComments();
      loadRemixInfo();
    } else {
      setComments([]);
      setCommentCount(0);
      setRemixSource(null);
    }
  }, [isOpen, recipe?.id]);

  const loadRemixInfo = async () => {
    if (!recipe?.id) return;

    setIsLoadingRemixInfo(true);
    try {
      const { getRemixSource } = await import('@services/recipes');
      const source = await getRemixSource(recipe.id);
      setRemixSource(source);
    } catch (error) {
      console.error('Failed to load remix info:', error);
    } finally {
      setIsLoadingRemixInfo(false);
    }
  };

  const loadComments = async () => {
    if (!recipe?.id) return;

    setIsLoadingComments(true);
    try {
      const { data, error } = await getRecipeComments(recipe.id, 50, 0);
      if (error) {
        console.error('Error loading comments:', error);
      } else {
        setComments(data || []);
        setCommentCount(data?.length || 0);
      }
    } catch (error) {
      console.error('Failed to load comments:', error);
    } finally {
      setIsLoadingComments(false);
    }
  };

  const handleCreateComment = async (text: string) => {
    if (!recipe?.id) {
      Alert.alert('Save Recipe First', 'Please save this recipe before commenting.');
      return;
    }
    
    if (!user?.id) {
      Alert.alert('Login Required', 'Please log in to comment.');
      return;
    }

    try {
      const { data, error } = await createComment(recipe.id, user.id, text);
      if (error) {
        Alert.alert('Error', 'Failed to post comment. Please try again.');
      } else {
        // Refresh comments after creating
        await loadComments();
      }
    } catch (error) {
      console.error('Failed to create comment:', error);
      Alert.alert('Error', 'Failed to post comment. Please try again.');
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!user?.id) return;

    try {
      const { success, error } = await deleteComment(commentId, user.id);
      if (error || !success) {
        throw new Error('Failed to delete');
      }
      // Refresh comments after deleting
      await loadComments();
    } catch (error) {
      console.error('Failed to delete comment:', error);
      throw error; // Re-throw to let CommentList handle the error
    }
  };

  if (!recipe) return null;

  return (
    <Modal
      visible={isOpen}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text size="xl" weight="bold" style={{ color: colors.text, marginBottom: 4 }}>
              {recipe.title.toLowerCase()}
            </Text>
            <Text size="sm" style={{ color: colors.textSecondary }}>
              {recipe.description}
            </Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={28} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* Metadata Row */}
        <View style={styles.metadataRow}>
          <View style={styles.metadataItem}>
            <Ionicons name="time-outline" size={18} color={colors.accentPrimary} />
            <Text size="sm" style={{ color: colors.text, marginLeft: 4 }}>
              {recipe.prepTime}m prep
            </Text>
          </View>
          <View style={styles.metadataItem}>
            <Ionicons name="flame-outline" size={18} color={colors.accentPrimary} />
            <Text size="sm" style={{ color: colors.text, marginLeft: 4 }}>
              {recipe.cookTime}m cook
            </Text>
          </View>
          <View style={styles.metadataItem}>
            <Ionicons name="people-outline" size={18} color={colors.accentPrimary} />
            <Text size="sm" style={{ color: colors.text, marginLeft: 4 }}>
              {recipe.servings} servings
            </Text>
          </View>
        </View>

        {/* Dietary Tags */}
        {recipe.dietaryTags && recipe.dietaryTags.length > 0 && (
          <View style={styles.tagsContainer}>
            {recipe.dietaryTags.map((tag, index) => (
              <Chip key={index} variant="outlined" size="sm" style={{ marginRight: 8, marginBottom: 8 }}>
                {tag}
              </Chip>
            ))}
          </View>
        )}

        {/* Remix Information */}
        {(remixSource || (recipe.remixes_count && recipe.remixes_count > 0)) && (
          <View style={[styles.remixInfoSection, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}>
            {/* Show if this is a remix */}
            {remixSource && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <Ionicons name="git-branch-outline" size={16} color={colors.accentPrimary} />
                <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap' }}>
                  <Text size="sm" style={{ color: colors.textSecondary }}>
                    Remixed from 
                  </Text>
                  <Text size="sm" weight="semibold" style={{ color: colors.text, marginLeft: 4 }}>
                    {remixSource.title}
                  </Text>
                </View>
              </View>
            )}
            
            {/* Show if this recipe has remixes */}
            {typeof recipe.remixes_count === 'number' && recipe.remixes_count > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="git-branch" size={16} color={colors.accentPrimary} />
                <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap' }}>
                  <Text size="sm" style={{ color: colors.textSecondary }}>
                    This recipe has been remixed 
                  </Text>
                  <Text size="sm" weight="semibold" style={{ color: colors.text, marginLeft: 4 }}>
                    {recipe.remixes_count} {recipe.remixes_count === 1 ? 'time' : 'times'}
                  </Text>
                </View>
              </View>
            )}
          </View>
        )}

        {/* Original Prompt */}
        {recipe.prompt && (
          <View style={[styles.promptSection, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <Ionicons name="bulb-outline" size={16} color={colors.textSecondary} />
              <Text size="sm" weight="medium" style={{ color: colors.textSecondary }}>
                Original Prompt
              </Text>
            </View>
            <Text size="sm" style={{ color: colors.text }}>
              {recipe.prompt}
            </Text>
          </View>
        )}

        {/* Remix Button */}
        {onRemix && (
          <TouchableOpacity 
            onPress={onRemix}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              marginHorizontal: 20,
              marginBottom: 16,
              paddingVertical: 12,
              paddingHorizontal: 20,
              backgroundColor: colors.backgroundSecondary,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <Ionicons name="git-branch-outline" size={20} color={colors.accentPrimary} />
            <Text size="base" weight="medium" style={{ color: colors.accentPrimary }}>
              Remix this recipe
            </Text>
          </TouchableOpacity>
        )}

        {/* Tabs */}
        <View style={[styles.tabs, { borderBottomColor: colors.border }]}>
          <TouchableOpacity
            style={[
              styles.tab,
              activeTab === 'ingredients' && { borderBottomColor: colors.accentPrimary, borderBottomWidth: 2 }
            ]}
            onPress={() => setActiveTab('ingredients')}
          >
            <Text 
              size="base" 
              weight={activeTab === 'ingredients' ? 'bold' : 'regular'}
              style={{ color: activeTab === 'ingredients' ? colors.text : colors.textSecondary }}
            >
              Ingredients
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tab,
              activeTab === 'steps' && { borderBottomColor: colors.accentPrimary, borderBottomWidth: 2 }
            ]}
            onPress={() => setActiveTab('steps')}
          >
            <Text 
              size="base" 
              weight={activeTab === 'steps' ? 'bold' : 'regular'}
              style={{ color: activeTab === 'steps' ? colors.text : colors.textSecondary }}
            >
              Steps
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tab,
              activeTab === 'comments' && { borderBottomColor: colors.accentPrimary, borderBottomWidth: 2 }
            ]}
            onPress={() => setActiveTab('comments')}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text 
                size="base" 
                weight={activeTab === 'comments' ? 'bold' : 'regular'}
                style={{ color: activeTab === 'comments' ? colors.text : colors.textSecondary }}
              >
                Comments
              </Text>
              {commentCount > 0 && (
                <View style={[styles.commentBadge, { backgroundColor: colors.accentPrimary }]}>
                  <Text size="xs" weight="semibold" style={{ color: colors.background }}>
                    {commentCount}
                  </Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
        </View>

        {/* Tab Content */}
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {activeTab === 'ingredients' && (
            <View>
              {safeArray(recipe.ingredients).map((ingredient, index) => (
                isInCookbook ? (
                  <TouchableOpacity
                    key={index}
                    style={styles.ingredientItem}
                    onPress={() => toggleIngredient(index)}
                  >
                    <Ionicons
                      name={checkedIngredients.has(index) ? "checkbox" : "square-outline"}
                      size={24}
                      color={checkedIngredients.has(index) ? colors.accentPrimary : colors.textSecondary}
                    />
                    <Text
                      size="base"
                      style={{
                        color: checkedIngredients.has(index) ? colors.textSecondary : colors.text,
                        marginLeft: 12,
                        flex: 1,
                        textDecorationLine: checkedIngredients.has(index) ? 'line-through' : 'none',
                      }}
                    >
                      {formatIngredientDisplay(ingredient)}
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <View key={index} style={styles.ingredientItem}>
                    <Text
                      size="base"
                      style={{
                        color: colors.text,
                        flex: 1,
                      }}
                    >
                      • {formatIngredientDisplay(ingredient)}
                    </Text>
                  </View>
                )
              ))}
            </View>
          )}

          {activeTab === 'steps' && (
            <View>
              {safeArray(recipe.steps).map((step, index) => (
                isInCookbook ? (
                  <TouchableOpacity
                    key={index}
                    style={[styles.stepItem, { borderBottomColor: colors.border }]}
                    onPress={() => toggleStep(index)}
                  >
                    <View style={styles.stepNumber}>
                      <Ionicons
                        name={checkedSteps.has(index) ? "checkbox" : "square-outline"}
                        size={24}
                        color={checkedSteps.has(index) ? colors.accentPrimary : colors.textSecondary}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        size="sm"
                        weight="medium"
                        style={{ color: colors.textSecondary, marginBottom: 4 }}
                      >
                        Step {index + 1}
                      </Text>
                      <Text
                        size="base"
                        style={{
                          color: checkedSteps.has(index) ? colors.textSecondary : colors.text,
                          textDecorationLine: checkedSteps.has(index) ? 'line-through' : 'none',
                        }}
                      >
                        {step}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ) : (
                  <View key={index} style={[styles.stepItem, { borderBottomColor: colors.border }]}>
                    <View style={{ flex: 1 }}>
                      <Text
                        size="sm"
                        weight="medium"
                        style={{ color: colors.textSecondary, marginBottom: 4 }}
                      >
                        Step {index + 1}
                      </Text>
                      <Text
                        size="base"
                        style={{ color: colors.text }}
                      >
                        {step}
                      </Text>
                    </View>
                  </View>
                )
              ))}
            </View>
          )}

          {activeTab === 'comments' && (
            <View style={styles.commentsContainer}>
              <CommentList
                comments={comments}
                currentUserId={user?.id}
                onDelete={handleDeleteComment}
                isLoading={isLoadingComments}
                onRefresh={loadComments}
              />
              {user && (
                <View style={{ marginTop: 16 }}>
                  <CommentInput
                    userAvatarUrl={user.avatar_url}
                    onSubmit={handleCreateComment}
                  />
                </View>
              )}
            </View>
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 16,
  },
  closeButton: {
    padding: 4,
    marginLeft: 8,
  },
  metadataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginBottom: 16,
  },
  metadataItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 20,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 24,
    marginBottom: 16,
  },
  promptSection: {
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  remixInfoSection: {
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    marginTop: 8,
    paddingHorizontal: 24,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  ingredientItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  stepItem: {
    flexDirection: 'row',
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  stepNumber: {
    marginRight: 12,
  },
  commentsContainer: {
    flex: 1,
  },
  commentBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

