import { View, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@components/base';
import { useTheme } from '@contexts';

interface CookbookHeaderProps {
  selectionMode?: boolean;
  onSelectPress?: () => void;
  onSearchPress?: () => void;
}

export function CookbookHeader({ selectionMode = false, onSelectPress, onSearchPress }: CookbookHeaderProps) {
  const { colors } = useTheme();

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 12,
        paddingTop: 0,
        paddingBottom: 0,
        position: 'relative',
      }}
    >
      {/* Left: Select/Cancel Button */}
      <TouchableOpacity
        onPress={onSelectPress}
        style={{
          padding: 8,
          position: 'absolute',
          left: 12,
        }}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Text size="base" weight="medium" style={{ color: colors.text }}>
          {selectionMode ? 'cancel' : 'select'}
        </Text>
      </TouchableOpacity>

      {/* Center: Title */}
      <Text size="lg" weight="semibold" style={{ color: colors.text }}>
        cookbook
      </Text>

      {/* Right: Search Button */}
      {onSearchPress && (
        <TouchableOpacity
          onPress={onSearchPress}
          style={{
            padding: 8,
            position: 'absolute',
            right: 12,
          }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="search" size={24} color={colors.text} />
        </TouchableOpacity>
      )}
    </View>
  );
}

