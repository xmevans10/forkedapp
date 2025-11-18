import { View } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { HistoryItem } from './HistoryItem';
import type { CompletionHistoryItem } from '@stores/recipe/slices/cookingModeSlice';
import type { RecipeInfo } from '@hooks/useCookingHistory';

interface HistoryGroupProps {
  dateKey: string; // YYYY-MM-DD format
  items: CompletionHistoryItem[];
  recipeInfo: Map<string, RecipeInfo>;
}

export function HistoryGroup({ dateKey, items, recipeInfo }: HistoryGroupProps) {
  const { colors } = useTheme();

  const formatDateHeader = (dateKey: string): string => {
    const date = new Date(dateKey + 'T00:00:00');
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    // Reset hours to compare dates only
    const dateOnly = new Date(date);
    dateOnly.setHours(0, 0, 0, 0);
    const todayOnly = new Date(today);
    todayOnly.setHours(0, 0, 0, 0);
    const yesterdayOnly = new Date(yesterday);
    yesterdayOnly.setHours(0, 0, 0, 0);

    if (dateOnly.getTime() === todayOnly.getTime()) {
      return 'Today';
    } else if (dateOnly.getTime() === yesterdayOnly.getTime()) {
      return 'Yesterday';
    } else {
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined,
      });
    }
  };

  return (
    <View style={{ marginBottom: 24 }}>
      <Text
        size="sm"
        weight="bold"
        style={{
          color: colors.textSecondary,
          marginBottom: 12,
          textTransform: 'uppercase',
          letterSpacing: 0.5,
        }}
      >
        {formatDateHeader(dateKey)}
      </Text>

      <View>
        {items.map(item => (
          <HistoryItem
            key={item.historyId}
            item={item}
            recipeInfo={recipeInfo.get(item.recipeId)}
          />
        ))}
      </View>
    </View>
  );
}

