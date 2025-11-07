import { View, TouchableOpacity } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';

type Tab = 'drafts' | 'saved';

interface CookbookTabsProps {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
  draftCount: number;
  savedCount: number;
}

export function CookbookTabs({
  activeTab,
  onTabChange,
  draftCount,
  savedCount,
}: CookbookTabsProps) {
  const { colors } = useTheme();

  return (
    <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border, paddingTop: 4 }}>
      <TouchableOpacity
        style={{
          flex: 1,
          paddingVertical: 12,
          alignItems: 'center',
          borderBottomWidth: activeTab === 'drafts' ? 2 : 0,
          borderBottomColor: colors.accentPrimary,
        }}
        onPress={() => onTabChange('drafts')}
        activeOpacity={0.7}
      >
        <Text
          size="base"
          weight={activeTab === 'drafts' ? 'bold' : 'regular'}
          style={{ color: activeTab === 'drafts' ? colors.text : colors.textSecondary }}
        >
          drafts
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={{
          flex: 1,
          paddingVertical: 12,
          alignItems: 'center',
          borderBottomWidth: activeTab === 'saved' ? 2 : 0,
          borderBottomColor: colors.accentPrimary,
        }}
        onPress={() => onTabChange('saved')}
        activeOpacity={0.7}
      >
        <Text
          size="base"
          weight={activeTab === 'saved' ? 'bold' : 'regular'}
          style={{ color: activeTab === 'saved' ? colors.text : colors.textSecondary }}
        >
          saved
        </Text>
      </TouchableOpacity>
    </View>
  );
}

