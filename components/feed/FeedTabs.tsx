import { View, TouchableOpacity } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';

type FeedTab = 'following' | 'foryou';

interface FeedTabsProps {
  activeTab: FeedTab;
  onTabChange: (tab: FeedTab) => void;
}

export function FeedTabs({ activeTab, onTabChange }: FeedTabsProps) {
  const { colors } = useTheme();

  return (
    <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border }}>
      <TouchableOpacity
        style={{
          flex: 1,
          paddingVertical: 7,
          alignItems: 'center',
          borderBottomWidth: activeTab === 'following' ? 1 : 0,
          borderBottomColor: colors.accentPrimary,
        }}
        onPress={() => onTabChange('following')}
        activeOpacity={0.7}
      >
        <Text
          size="xs"
          weight={activeTab === 'following' ? 'bold' : 'regular'}
          style={{ color: activeTab === 'following' ? colors.text : colors.textSecondary }}
        >
          following
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={{
          flex: 1,
          paddingVertical: 7,
          alignItems: 'center',
          borderBottomWidth: activeTab === 'foryou' ? 1 : 0,
          borderBottomColor: colors.accentPrimary,
        }}
        onPress={() => onTabChange('foryou')}
        activeOpacity={0.7}
      >
        <Text
          size="xs"
          weight={activeTab === 'foryou' ? 'bold' : 'regular'}
          style={{ color: activeTab === 'foryou' ? colors.text : colors.textSecondary }}
        >
          for you
        </Text>
      </TouchableOpacity>
    </View>
  );
}







