import { View, Animated, TouchableOpacity } from 'react-native';
import { Text, Skeleton } from '@components/base';
import { useTheme } from '@contexts';

interface UserStats {
  followersCount?: number;
  followingCount?: number;
  totalLikes?: number;
}

interface ProfileStatsProps {
  isLoading: boolean;
  stats: UserStats | null;
  recipesCount: number;
  onRecipesPress: () => void;
  onFollowersPress: () => void;
  onFollowingPress: () => void;
  recipesScale: Animated.Value;
  followersScale: Animated.Value;
  followingScale: Animated.Value;
  onStatPressIn: (scale: Animated.Value) => void;
  onStatPressOut: (scale: Animated.Value) => void;
}

export function ProfileStats({
  isLoading,
  stats,
  recipesCount,
  onRecipesPress,
  onFollowersPress,
  onFollowingPress,
  recipesScale,
  followersScale,
  followingScale,
  onStatPressIn,
  onStatPressOut,
}: ProfileStatsProps) {
  const { colors } = useTheme();

  if (isLoading) {
    return (
      <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-around', marginLeft: 20 }}>
        <View style={{ alignItems: 'center' }}>
          <View style={{ marginBottom: 2 }}>
            <Skeleton width={24} height={16} />
          </View>
          <Text size="xs" style={{ color: colors.textSecondary }}>
            recipes
          </Text>
        </View>
        <View style={{ alignItems: 'center' }}>
          <View style={{ marginBottom: 2 }}>
            <Skeleton width={24} height={16} />
          </View>
          <Text size="xs" style={{ color: colors.textSecondary }}>
            followers
          </Text>
        </View>
        <View style={{ alignItems: 'center' }}>
          <View style={{ marginBottom: 2 }}>
            <Skeleton width={24} height={16} />
          </View>
          <Text size="xs" style={{ color: colors.textSecondary }}>
            following
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-around', marginLeft: 20 }}>
      <Animated.View style={{ transform: [{ scale: recipesScale }] }}>
        <TouchableOpacity
          style={{ alignItems: 'center', minHeight: 44, minWidth: 44, justifyContent: 'center' }}
          onPress={onRecipesPress}
          onPressIn={() => onStatPressIn(recipesScale)}
          onPressOut={() => onStatPressOut(recipesScale)}
          accessibilityLabel={`${recipesCount} recipes, button`}
          accessibilityRole="button"
        >
          <Text size="lg" weight="bold" style={{ color: colors.text }}>
            {recipesCount}
          </Text>
          <Text size="xs" weight="medium" style={{ color: colors.textSecondary, marginTop: 2, textTransform: 'uppercase' }}>
            recipes
          </Text>
        </TouchableOpacity>
      </Animated.View>

      <Animated.View style={{ transform: [{ scale: followersScale }] }}>
        <TouchableOpacity
          style={{ alignItems: 'center', minHeight: 44, minWidth: 44, justifyContent: 'center' }}
          onPress={onFollowersPress}
          onPressIn={() => onStatPressIn(followersScale)}
          onPressOut={() => onStatPressOut(followersScale)}
          accessibilityLabel={`${stats?.followersCount ?? 0} followers, button`}
          accessibilityRole="button"
        >
          <Text size="lg" weight="semibold" style={{ color: colors.text }}>
            {stats?.followersCount ?? 0}
          </Text>
          <Text size="xs" weight="medium" style={{ color: colors.textSecondary, marginTop: 2, textTransform: 'uppercase' }}>
            followers
          </Text>
        </TouchableOpacity>
      </Animated.View>

      <Animated.View style={{ transform: [{ scale: followingScale }] }}>
        <TouchableOpacity
          style={{ alignItems: 'center', minHeight: 44, minWidth: 44, justifyContent: 'center' }}
          onPress={onFollowingPress}
          onPressIn={() => onStatPressIn(followingScale)}
          onPressOut={() => onStatPressOut(followingScale)}
          accessibilityLabel={`${stats?.followingCount ?? 0} following, button`}
          accessibilityRole="button"
        >
          <Text size="lg" weight="semibold" style={{ color: colors.text }}>
            {stats?.followingCount ?? 0}
          </Text>
          <Text size="xs" weight="medium" style={{ color: colors.textSecondary, marginTop: 2, textTransform: 'uppercase' }}>
            following
          </Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}
