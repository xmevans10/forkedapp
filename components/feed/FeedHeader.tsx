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
        paddingHorizontal: 9,
        paddingTop: 6,
        paddingBottom: 6,
        position: 'relative',
      }}
    >
      <Logo size="lg" />

      <TouchableOpacity
        onPress={onSearchPress}
        style={{
          padding: 6,
          position: 'absolute',
          right: 9,
        }}
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      >
        <Ionicons name="search" size={18} color={colors.text} />
      </TouchableOpacity>
    </View>
  );
}
