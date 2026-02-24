import { View, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Logo } from '@components/base';
import { useTheme } from '@contexts';

interface FeedHeaderProps {
  onSearchPress: () => void;
}

export function FeedHeader({ onSearchPress }: FeedHeaderProps) {
  const { colors } = useTheme();

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 12,
        height: 56, // Explicit header height
        backgroundColor: colors.background,
        position: 'relative',
      }}
    >
      <Logo size="header" />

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
    </View>
  );
}
