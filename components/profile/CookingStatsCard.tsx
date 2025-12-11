import { View, TouchableOpacity } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';

interface CookingStatsCardProps {
  totalCookedRecipes: number;
  currentStreak: number;
  onViewHistory?: () => void;
}

export function CookingStatsCard({
  totalCookedRecipes,
  currentStreak,
  onViewHistory,
}: CookingStatsCardProps) {
  const { colors } = useTheme();

  const showHistoryButton = typeof onViewHistory === 'function';

  return (
    <View
      style={{
        backgroundColor: colors.background,
        borderRadius: 12,
        paddingVertical: 10,
        paddingHorizontal: 12,
        marginHorizontal: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: colors.border,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 2,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <Text size="sm" weight="semibold" lowercase={false} style={{ color: colors.text }}>
          Cooking Activity
        </Text>
        {showHistoryButton && (
          <TouchableOpacity
            onPress={onViewHistory}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: colors.border,
            }}
            accessibilityRole="button"
            accessibilityLabel="View cooking history"
          >
            <Text size="xs" weight="semibold" lowercase={false} style={{ color: colors.accentPrimary }}>
              History
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Stats Grid */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
        {/* Total Recipes */}
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text size="lg" weight="bold" style={{ color: colors.text }}>
            {totalCookedRecipes}
          </Text>
          <Text size="xs" weight="medium" lowercase={false} style={{ color: colors.textSecondary, marginTop: 2 }}>
            Total Recipes
          </Text>
        </View>

        {/* Current Streak */}
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text size="lg" weight="bold" style={{ color: colors.text }}>
            {currentStreak}
          </Text>
          <Text size="xs" weight="medium" lowercase={false} style={{ color: colors.textSecondary, marginTop: 2 }}>
            Day Streak
          </Text>
        </View>
      </View>
    </View>
  );
}
