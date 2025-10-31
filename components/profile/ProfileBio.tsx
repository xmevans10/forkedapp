import { View, TouchableOpacity } from 'react-native';
import { Text, Avatar } from '@components/base';
import { useTheme } from '@contexts';

interface User {
  display_name?: string;
  username?: string;
  bio?: string;
}

interface ProfileBioProps {
  user: User | null;
  isBioExpanded: boolean;
  onBioToggle: () => void;
}

export function ProfileBio({ user, isBioExpanded, onBioToggle }: ProfileBioProps) {
  const { colors } = useTheme();

  return (
    <View style={{ paddingHorizontal: 20, paddingBottom: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 16 }}>
        {/* Profile Picture */}
        <View accessibilityLabel="Profile photo">
          <Avatar size="lg" showShadow showBorder />
        </View>

        {/* Stats Section - Placeholder, actual stats rendered separately */}
        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-around', marginLeft: 20 }}>
          {/* Stats go here via ProfileStats component */}
        </View>
      </View>

      {/* Username and Bio Section */}
      <View style={{ marginBottom: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
          <Text size="lg" weight="bold" style={{ color: colors.text }}>
            {user?.display_name || 'User'}
          </Text>
        </View>
        {user?.display_name && (
          <Text size="sm" style={{ color: colors.textSecondary, marginBottom: 4 }}>
            @{user?.username || 'username'}
          </Text>
        )}

        {/* Bio */}
        {user?.bio && (
          <TouchableOpacity onPress={onBioToggle} style={{ marginBottom: 4 }}>
            <Text
              size="sm"
              style={{ color: colors.text }}
              numberOfLines={isBioExpanded ? undefined : 3}
            >
              {user.bio}
            </Text>
            {user.bio.length > 100 && (
              <Text size="xs" style={{ color: colors.accentPrimary, marginTop: 4 }}>
                {isBioExpanded ? 'Show less' : 'More'}
              </Text>
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}
