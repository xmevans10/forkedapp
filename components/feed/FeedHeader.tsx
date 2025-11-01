import { View, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, Logo } from '@components/base';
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
        paddingTop: 0,
        paddingBottom: 0,
        position: 'relative',
      }}
    >
      <Logo size="lg" />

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
