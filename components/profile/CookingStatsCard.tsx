import { View, TouchableOpacity } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import { formatTimeAgo } from '@utils/formatting';

interface CookingStatsCardProps {
  totalCookedRecipes: number;
  currentStreak: number;
  lastCookedAt: number | null;
  onViewHistory: () => void;
}

export function CookingStatsCard({
  totalCookedRecipes,
  currentStreak,
  lastCookedAt,
  onViewHistory,
}: CookingStatsCardProps) {
  const { colors } = useTheme();

  const formatLastCooked = (timestamp: number | null): string => {
    if (!timestamp) return 'Never';
    return formatTimeAgo(timestamp);
  };

  return (
    <View
      style={{
        backgroundColor: colors.background,
        borderRadius: 12,
        padding: 16,
        marginHorizontal: 16,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: colors.border,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 2,
      }}
    >
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
        <Ionicons name="restaurant-outline" size={20} color={colors.accentPrimary} />
        <Text size="sm" weight="semibold" style={{ color: colors.text, marginLeft: 8 }}>
          Cooking Activity
        </Text>
      </View>

      {/* Stats Grid */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 }}>
        {/* Total Recipes */}
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text size="lg" weight="bold" style={{ color: colors.text }}>
            {totalCookedRecipes}
          </Text>
          <Text size="xs" weight="medium" style={{ color: colors.textSecondary, marginTop: 4 }}>
            Total Recipes
          </Text>
        </View>

        {/* Current Streak */}
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text size="lg" weight="bold" style={{ color: colors.text }}>
            {currentStreak}
          </Text>
          <Text size="xs" weight="medium" style={{ color: colors.textSecondary, marginTop: 4 }}>
            Day Streak
          </Text>
        </View>

        {/* Last Cooked */}
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text size="sm" weight="medium" style={{ color: colors.text }}>
            {formatLastCooked(lastCookedAt)}
          </Text>
          <Text size="xs" weight="medium" style={{ color: colors.textSecondary, marginTop: 4 }}>
            Last Cooked
          </Text>
        </View>
      </View>

      {/* View History CTA */}
      <TouchableOpacity
        onPress={onViewHistory}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          paddingVertical: 8,
          paddingHorizontal: 12,
          borderRadius: 8,
          backgroundColor: colors.backgroundSecondary,
          borderWidth: 1,
          borderColor: colors.border,
        }}
        accessibilityRole="button"
        accessibilityLabel="View cooking history"
      >
        <Ionicons name="time-outline" size={16} color={colors.accentPrimary} />
        <Text size="sm" weight="medium" style={{ color: colors.accentPrimary, marginLeft: 6 }}>
          View History
        </Text>
      </TouchableOpacity>
    </View>
  );
}

