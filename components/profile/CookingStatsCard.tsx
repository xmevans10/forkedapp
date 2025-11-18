import { View } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';

interface CookingStatsCardProps {
  totalCookedRecipes: number;
  currentStreak: number;
}

export function CookingStatsCard({
  totalCookedRecipes,
  currentStreak,
}: CookingStatsCardProps) {
  const { colors } = useTheme();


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
      {/* Stats Grid */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
        {/* Total Recipes */}
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text size="lg" weight="bold" style={{ color: colors.text }}>
            {totalCookedRecipes}
          </Text>
          <Text size="xs" weight="medium" style={{ color: colors.textSecondary, marginTop: 2 }}>
            Total Recipes
          </Text>
        </View>

        {/* Current Streak */}
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text size="lg" weight="bold" style={{ color: colors.text }}>
            {currentStreak}
          </Text>
          <Text size="xs" weight="medium" style={{ color: colors.textSecondary, marginTop: 2 }}>
            Day Streak
          </Text>
        </View>
      </View>
    </View>
  );
}

