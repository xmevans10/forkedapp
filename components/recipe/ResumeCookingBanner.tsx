import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useRecipeStore } from '@stores';
import { useTheme } from '@contexts';
import { Text } from '@components/base';

export const ResumeCookingBanner: React.FC = () => {
  const { colors } = useTheme();
  const router = useRouter();

  // Store selectors
  const hasActiveSession = useRecipeStore((s) => s.selectHasActiveCookingSession());
  const recipeName = useRecipeStore((s) => s.recipeName);
  const stepIndex = useRecipeStore((s) => s.stepIndex);
  const stepsLength = useRecipeStore((s) => s.steps.length);
  const recipeId = useRecipeStore((s) => s.recipeId);

  // Only render if we have an active session with valid data
  if (!hasActiveSession || !recipeId || !recipeName) {
    return null;
  }

  const handlePress = () => {
    // Additional guard in case state changes between render and tap
    if (!recipeId) {
      console.error('[ResumeCookingBanner] Cannot navigate: recipeId is undefined');
      return;
    }
    try {
      router.push(`/recipe/${recipeId}?openStepper=true`);
    } catch (error) {
      console.error('[ResumeCookingBanner] Navigation failed:', error);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.accentPrimary }]}>
      <TouchableOpacity
        style={styles.content}
        onPress={handlePress}
        activeOpacity={0.8}
      >
        <View style={styles.leftContent}>
          <Ionicons name="restaurant" size={20} color={colors.background} />
          <View style={styles.textContainer}>
            <Text size="base" weight="semibold" style={{ color: colors.background }}>
              Resume Cooking
            </Text>
            <Text size="sm" style={{ color: colors.background, opacity: 0.9 }}>
              {recipeName} • Step {stepIndex + 1} of {stepsLength}
            </Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.background} />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 4,
    borderRadius: 12,
    overflow: 'hidden',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  leftContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  textContainer: {
    marginLeft: 12,
    flex: 1,
  },
});

