import { useState } from 'react';
import { View, TouchableOpacity, StyleSheet, Share, Alert, Modal, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { Text, Input, TextArea } from '@components/base';
import { ForkModal } from '@components/recipe';
import { useTheme } from '@contexts';

interface RecipeDetailActionsProps {
  recipe: any;
  isOwner: boolean;
  onPost: () => void;
  onSaveEdit: (updates: any) => Promise<void>;
  onDelete: () => void;
  onStartCooking: () => void;
  onForkSubmit: (changes: any) => void;
}

export function RecipeDetailActions({
  recipe,
  isOwner,
  onPost,
  onSaveEdit,
  onDelete,
  onStartCooking,
  onForkSubmit,
}: RecipeDetailActionsProps) {
  const { colors } = useTheme();
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isForkModalOpen, setIsForkModalOpen] = useState(false);
  const [recipeToFork, setRecipeToFork] = useState<any>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCaption, setEditCaption] = useState('');
  const [isSavingEdits, setIsSavingEdits] = useState(false);

  const handleShare = async () => {
    try {
      // Use direct Supabase Edge Function URL until domain proxy is configured
      // Format: https://{project-ref}.supabase.co/functions/v1/recipe-share/{recipeId}
      const supabaseUrl = Constants.expoConfig?.extra?.SUPABASE_URL || '';
      const projectRef = supabaseUrl.replace('https://', '').replace('.supabase.co', '');
      const shareUrl = `https://${projectRef}.supabase.co/functions/v1/recipe-share/${recipe.id}`;

      if (Platform.OS === 'ios') {
        // iOS: Use only url parameter - iOS will generate preview from Open Graph tags
        // Including message can cause binary plist encoding issues
        await Share.share({
          url: shareUrl,
        });
      } else {
        // Android: Use message and title (Android doesn't support url parameter)
        const shareText = `Check out this recipe: ${recipe.title}\n\nBy ${recipe.authorName} (@${recipe.author})`;
        await Share.share({
          message: `${shareText}\n\n${shareUrl}`,
          title: recipe.title,
        });
      }
    } catch (error) {
      console.error('Share failed:', error);
    }
  };

  const handleEdit = () => {
    // Only allow editing drafts (is_public === false)
    if (recipe.is_public) {
      Alert.alert('published recipes cannot be edited', 'only draft recipes can be modified.');
      return;
    }

    setEditTitle(recipe.title || '');
    setEditDescription(recipe.description || '');
    setEditCaption(recipe.caption || '');
    setIsEditMode(true);
  };

  const handleSaveEdit = async () => {
    if (!editTitle.trim()) {
      Alert.alert('missing title', 'please enter a title for your recipe.');
      return;
    }

    try {
      setIsSavingEdits(true);
      const updates = {
        title: editTitle.trim(),
        description: editDescription.trim() || null,
        caption: editCaption.trim() || null,
      };

      await onSaveEdit(updates);
      setIsEditMode(false);
      Alert.alert('success!', 'recipe updated successfully! ✨');
    } catch (error) {
      console.error('Error updating recipe:', error);
      Alert.alert('oops!', 'couldn\'t update that recipe. try again?');
    } finally {
      setIsSavingEdits(false);
    }
  };

  const handleFork = () => {
    setRecipeToFork(recipe);
    setIsForkModalOpen(true);
  };

  return (
    <>
      {/* Action Menu Button */}
      <View style={{
        position: 'absolute',
        top: 12,
        right: 12,
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: colors.background,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 2,
      }}>
        <TouchableOpacity
          onPress={() => setShowActionMenu(true)}
          style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}
          activeOpacity={0.8}
        >
          <Ionicons name="ellipsis-vertical" size={20} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Bottom action button */}
      <View style={styles.bottomActions}>
        {isOwner && !recipe.is_public ? (
          <TouchableOpacity onPress={onPost} style={[styles.button, { backgroundColor: colors.accentPrimary }]}>
            <Text size="base" weight="semibold" style={{ color: '#FFFFFF' }}>
              post to feed
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity onPress={onStartCooking} style={[styles.button, { backgroundColor: colors.accentPrimary }]}>
            <Text size="base" weight="semibold" style={{ color: '#FFFFFF' }}>
              start cooking
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Action Menu */}
      <Modal visible={showActionMenu} transparent animationType="fade" onRequestClose={() => setShowActionMenu(false)}>
        <TouchableOpacity style={styles.actionMenuOverlay} activeOpacity={1} onPress={() => setShowActionMenu(false)}>
          <View style={[styles.actionMenu, { backgroundColor: colors.background }]}>
            {/* Edit Recipe - Only show for drafts */}
            {!recipe?.is_public && (
              <TouchableOpacity style={styles.actionMenuItem} onPress={() => { setShowActionMenu(false); handleEdit(); }}>
                <Ionicons name="create-outline" size={20} color={colors.accentPrimary} />
                <Text size="base" style={{ color: colors.text, marginLeft: 12 }}>
                  edit recipe
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.actionMenuItem} onPress={() => { setShowActionMenu(false); handleFork(); }}>
              <Ionicons name="git-branch-outline" size={20} color={colors.text} />
              <Text size="base" style={{ color: colors.text, marginLeft: 12 }}>
                fork recipe
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionMenuItem} onPress={() => { setShowActionMenu(false); handleShare(); }}>
              <Ionicons name="share-outline" size={20} color={colors.text} />
              <Text size="base" style={{ color: colors.text, marginLeft: 12 }}>
                share recipe
              </Text>
            </TouchableOpacity>
            {/* Delete Recipe - Only show for drafts */}
            {!recipe?.is_public && (
              <TouchableOpacity style={styles.actionMenuItem} onPress={() => { setShowActionMenu(false); onDelete(); }}>
                <Ionicons name="trash-outline" size={20} color={colors.error} />
                <Text size="base" style={{ color: colors.error, marginLeft: 12 }}>
                  delete recipe
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Edit Modal */}
      <Modal visible={isEditMode} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setIsEditMode(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setIsEditMode(false)}>
              <Text size="base" weight="medium" style={{ color: colors.textSecondary }}>
                cancel
              </Text>
            </TouchableOpacity>
            <Text size="lg" weight="semibold" style={{ color: colors.text }}>
              edit recipe
            </Text>
            <TouchableOpacity onPress={handleSaveEdit} disabled={isSavingEdits}>
              <Text size="base" weight="semibold" style={{ color: isSavingEdits ? colors.textSecondary : colors.accentPrimary }}>
                {isSavingEdits === true ? 'saving...' : 'save'}
              </Text>
            </TouchableOpacity>
          </View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20 }}>
            <Input value={editTitle} onChangeText={setEditTitle} placeholder="recipe title" maxLength={200} />
            <TextArea value={editDescription} onChangeText={setEditDescription} placeholder="describe your recipe" maxLength={200} />
            <Input value={editCaption} onChangeText={setEditCaption} placeholder="add a short caption" maxLength={200} />
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Fork Modal */}
      <ForkModal
        visible={isForkModalOpen}
        onClose={() => setIsForkModalOpen(false)}
        onSubmit={async (changes) => {
          if (!recipeToFork) return;
          const { logTelemetry } = await import('@utils/telemetry');
          logTelemetry('fork_started', { original_recipe_id: recipeToFork.id });
          setIsForkModalOpen(false);
          onForkSubmit(changes);
        }}
        recipe={recipeToFork}
      />
    </>
  );
}

const styles = StyleSheet.create({
  actionButton: { alignItems: 'center', padding: 6 },
  bottomActions: { marginTop: 32, marginBottom: 16, paddingHorizontal: 24 },
  button: { paddingVertical: 16, borderRadius: 8, alignItems: 'center' },
  actionMenuOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'flex-start', alignItems: 'flex-end', paddingTop: 56, paddingRight: 12 },
  actionMenu: { borderRadius: 12, paddingVertical: 8, minWidth: 200 },
  actionMenuItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 16 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#E5E5E5' },
});
