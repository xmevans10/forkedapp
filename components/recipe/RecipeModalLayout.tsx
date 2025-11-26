import { View, TouchableOpacity, StyleSheet, Animated, Text as RNText } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { recipeTokens } from '@constants/recipeTokens';
import type { GeneratedRecipe } from '@services/recipeGeneration';

type TabType = 'ingredients' | 'steps' | 'comments';

interface RecipeModalLayoutProps {
  recipe: GeneratedRecipe | null;
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  onClose: () => void;
  remixSource: any;
  remixesCount?: number;
  servingsMultiplier: number;
  commentCount: number;
  headerStyle: Animated.AnimatedProps<any>;
  headerHeight: number;
}

export function RecipeModalLayout({
  recipe,
  activeTab,
  onTabChange,
  onClose,
  remixSource,
  remixesCount,
  servingsMultiplier,
  commentCount,
  headerStyle,
  headerHeight,
}: RecipeModalLayoutProps) {
  const { colors } = useTheme();

  if (!recipe) return null;

  const titleText = String(recipe.title || 'Untitled Recipe');
  const descriptionText = String(recipe.description || '');

  // Check if this is a gruel recipe (bad prompt fallback)
  const isGruelRecipe =
    titleText.toLowerCase().includes('gruel') ||
    descriptionText.toLowerCase().includes('bad prompt detected');

  // Show prompt if it exists, has content, and is not a gruel recipe
  const shouldShowPrompt =
    recipe.prompt && String(recipe.prompt).trim().length > 0 && !isGruelRecipe;
  const promptText = shouldShowPrompt ? String(recipe.prompt).trim() : '';

  return (
    <>
      {/* Header Image */}
      <Animated.View style={[styles.headerImageContainer, { height: headerHeight }]}>
        <Animated.Image
          source={
            (recipe as any).imageUrl || (recipe as any).image_url
              ? { uri: (recipe as any).imageUrl || (recipe as any).image_url }
              : require('@assets/icon.png') // Placeholder
          }
          style={[styles.headerImage, headerStyle]}
          resizeMode="cover"
        />
        {/* Gradient Overlay */}
        <View style={styles.gradientOverlay} />
        {/* Close Button */}
        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
          <Ionicons name="close" size={28} color="white" />
        </TouchableOpacity>
        {/* Title Overlay */}
        <View style={styles.titleOverlay}>
          <Text size="xl" weight="bold" style={{ color: 'white', marginBottom: 4 }}>
            {titleText.toLowerCase()}
          </Text>
          {shouldShowPrompt && (
            <Text size="sm" style={{ color: 'rgba(255,255,255,0.8)', marginBottom: 4 }}>
              original prompt: <RNText style={{ fontStyle: 'italic' }}>{promptText}</RNText>
            </Text>
          )}
          <Text size="sm" style={{ color: 'rgba(255,255,255,0.8)', fontStyle: 'italic' }}>
            {descriptionText}
          </Text>
        </View>
      </Animated.View>

      {/* Tabs */}
      <View style={[styles.tabs, { backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <TouchableOpacity
          style={styles.tab}
          onPress={() => onTabChange('ingredients')}
        >
          <View style={[
            { flex: 1, alignItems: 'center' },
            activeTab === 'ingredients' && { borderBottomColor: colors.accentPrimary, borderBottomWidth: 2, marginHorizontal: 4 }
          ]}>
            <Text 
              size="base" 
              weight={activeTab === 'ingredients' ? 'bold' : 'regular'}
              style={{ color: activeTab === 'ingredients' ? colors.text : colors.textSecondary }}
            >
              Ingredients
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tab}
          onPress={() => onTabChange('steps')}
        >
          <View style={[
            { flex: 1, alignItems: 'center' },
            activeTab === 'steps' && { borderBottomColor: colors.accentPrimary, borderBottomWidth: 2, marginHorizontal: 4 }
          ]}>
            <Text 
              size="base" 
              weight={activeTab === 'steps' ? 'bold' : 'regular'}
              style={{ color: activeTab === 'steps' ? colors.text : colors.textSecondary }}
            >
              Steps
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tab}
          onPress={() => onTabChange('comments')}
        >
          <View style={[
            { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
            activeTab === 'comments' && { borderBottomColor: colors.accentPrimary, borderBottomWidth: 2, marginHorizontal: 4 }
          ]}>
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

      {/* Metadata Row */}
      <View style={styles.metadataRow}>
        <View style={styles.metadataItem}>
          <Ionicons name="time-outline" size={18} color={colors.accentPrimary} />
          <Text size="sm" style={{ color: colors.text, marginLeft: 4 }}>
            {String(recipe.prepTime || 0)}m prep
          </Text>
        </View>
        <View style={styles.metadataItem}>
          <Ionicons name="flame-outline" size={18} color={colors.accentPrimary} />
          <Text size="sm" style={{ color: colors.text, marginLeft: 4 }}>
            {String(recipe.cookTime || 0)}m cook
          </Text>
        </View>
        <View style={styles.metadataItem}>
          <Ionicons name="people-outline" size={18} color={colors.accentPrimary} />
          <Text size="sm" style={{ color: colors.text, marginLeft: 4 }}>
            {String(Math.round((recipe.servings || 4) * servingsMultiplier))} servings
          </Text>
        </View>
      </View>

      {/* Fork Information */}
      {(remixSource || (remixesCount && remixesCount > 0)) && (
        <View style={[styles.forkSection, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}>
          {remixSource && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <Ionicons name="git-branch-outline" size={16} color={colors.accentPrimary} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                <Text size="sm" style={{ color: colors.textSecondary }}>
                  Forked from
                </Text>
                <Text size="sm" weight="semibold" style={{ color: colors.text, marginLeft: 4 }}>
                  {String(remixSource.title || 'Unknown Recipe')}
                </Text>
              </View>
            </View>
          )}
          
          {typeof remixesCount === 'number' && remixesCount > 0 && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="git-branch" size={16} color={colors.accentPrimary} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                <Text size="sm" style={{ color: colors.textSecondary }}>
                  This recipe has been forked
                </Text>
                <Text size="sm" weight="semibold" style={{ color: colors.text, marginLeft: 4 }}>
                  {String(remixesCount)} {remixesCount === 1 ? 'time' : 'times'}
                </Text>
              </View>
            </View>
          )}
        </View>
      )}

    </>
  );
}

const styles = StyleSheet.create({
  headerImageContainer: {
    position: 'relative',
    overflow: 'hidden',
  },
  headerImage: {
    width: '100%',
    height: '100%',
  },
  gradientOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 100,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  closeButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  titleOverlay: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    paddingHorizontal: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  tab: {
    paddingVertical: 16,
    paddingHorizontal: 8,
    marginRight: 24,
  },
  commentBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  metadataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginBottom: 16,
    marginTop: 16,
  },
  metadataItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 20,
  },
  forkSection: {
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 16,
    borderRadius: recipeTokens.radius.md,
    borderWidth: 1,
  },
});
