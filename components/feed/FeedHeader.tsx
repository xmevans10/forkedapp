import { View, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@components/base';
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
        justifyContent: 'space-between',
        paddingHorizontal: 24,
        paddingTop: 16,
        paddingBottom: 8,
      }}
    >
      <Text size="xxl" weight="bold" style={{ color: colors.text }}>
        forked
      </Text>

      <TouchableOpacity
        onPress={onSearchPress}
        style={{
          padding: 8,
        }}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Ionicons name="search" size={24} color={colors.text} />
      </TouchableOpacity>
    </View>
  );
}
