import { View, TouchableOpacity } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { formatDuration } from '@utils/formatting';
import type { CompletionHistoryItem } from '@stores/recipe/slices/cookingModeSlice';
import type { RecipeInfo } from '@hooks/useCookingHistory';

interface HistoryItemProps {
  item: CompletionHistoryItem;
  recipeInfo: RecipeInfo | undefined;
}

export function HistoryItem({ item, recipeInfo }: HistoryItemProps) {
  const { colors } = useTheme();

  const handlePress = () => {
    router.push(`/recipe/${item.recipeId}`);
  };

  const formatCompletionTime = (timestamp: number): string => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const recipeTitle = recipeInfo?.title || 'Unknown Recipe';

  return (
    <TouchableOpacity
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 16,
        backgroundColor: colors.backgroundSecondary,
        borderRadius: 8,
        marginBottom: 8,
      }}
      onPress={handlePress}
    >
      <View style={{ flex: 1 }}>
        <Text size="sm" weight="semibold" style={{ color: colors.text, marginBottom: 4 }}>
          {recipeTitle}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text size="xs" style={{ color: colors.textSecondary }}>
            {formatDuration(item.durationMs)} • {formatCompletionTime(item.completedAt)}
          </Text>
        </View>
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
    </TouchableOpacity>
  );
}

