import { View, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import type { User } from '@types';

interface ProfileHeaderProps {
  user: Pick<User, 'username'> | null;
  onSettingsPress: () => void;
  onSetUsernamePress: () => void;
}

export function ProfileHeader({
  user,
  onSettingsPress,
  onSetUsernamePress,
}: ProfileHeaderProps) {
  const { colors } = useTheme();

  return (
    <View>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 16, paddingBottom: 8 }}>
        <TouchableOpacity
          onPress={onSettingsPress}
          accessibilityRole="button"
          accessibilityLabel="Open settings"
          style={{
            padding: 8,
            borderRadius: 999,
            backgroundColor: colors.backgroundSecondary,
          }}
        >
          <Ionicons name="settings-outline" size={20} color={colors.text} />
        </TouchableOpacity>
      </View>
      {/* Username prompt banner */}
      {(!user?.username || user?.username.startsWith('cook-')) && (
        <View
          style={{
            backgroundColor: `${colors.accentPrimary}15`,
            borderColor: colors.accentPrimary,
            borderWidth: 1,
            margin: 16,
            borderRadius: 12,
            padding: 12,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text size="sm" style={{ color: colors.text }}>
              Pick a username to personalize your profile.
            </Text>
            <TouchableOpacity
              onPress={onSetUsernamePress}
              style={{ paddingVertical: 8, paddingHorizontal: 12, backgroundColor: colors.accentPrimary, borderRadius: 8 }}
              accessibilityRole="button"
            >
              <Text size="sm" weight="bold" style={{ color: '#FFFFFF' }}>
                Set username
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

