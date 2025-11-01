import { View, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, Button } from '@components/base';
import { useTheme } from '@contexts';
import type { UserProfile } from '@stores/authStore';

interface ProfileHeaderProps {
  user: UserProfile | null;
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

      {/* Header - Instagram Style */}
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingHorizontal: 20,
          paddingTop: 16,
          paddingBottom: 16,
        }}
      >
        <View style={{ width: 44 }} />
        <Text
          size="lg"
          weight="semibold"
          style={{ color: colors.text, textAlign: 'center' }}
          accessibilityRole="header"
        >
          {user?.display_name || user?.username || 'Profile'}
        </Text>
        <TouchableOpacity
          onPress={onSettingsPress}
          style={{ padding: 12, minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' }}
        >
          <Ionicons name="settings-outline" size={24} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>
    </View>
  );
}


