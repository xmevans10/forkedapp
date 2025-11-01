import { View, TouchableOpacity } from 'react-native';
import { Text } from '@components/base';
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
    <View style={{ flexShrink: 1 }}>
      {/* Username Handle */}
      <Text size="sm" style={{ color: colors.textSecondary, marginBottom: user?.bio ? 4 : 0 }}>
        @{user?.username || 'username'}
      </Text>

      {/* Bio */}
      {user?.bio ? (
        <TouchableOpacity onPress={onBioToggle}>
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
      ) : null}
    </View>
  );
}

