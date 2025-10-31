import { View, TouchableOpacity } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';

type Tab = 'published' | 'drafts';

interface CookbookTabsProps {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
  draftCount: number;
  publishedCount: number;
}

export function CookbookTabs({
  activeTab,
  onTabChange,
  draftCount,
  publishedCount,
}: CookbookTabsProps) {
  const { colors } = useTheme();

  return (
    <View
      style={{
        flexDirection: 'row',
        paddingHorizontal: 24,
        marginBottom: 16,
        gap: 12,
      }}
    >
      <TouchableOpacity
        style={{
          flex: 1,
          paddingVertical: 12,
          borderRadius: 8,
          backgroundColor: activeTab === 'drafts' ? colors.accentPrimary : colors.backgroundSecondary,
        }}
        onPress={() => onTabChange('drafts')}
      >
        <Text
          size="sm"
          weight="semibold"
          style={{
            color: activeTab === 'drafts' ? '#FFFFFF' : colors.textSecondary,
            textAlign: 'center',
          }}
        >
          drafts ({draftCount})
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={{
          flex: 1,
          paddingVertical: 12,
          borderRadius: 8,
          backgroundColor: activeTab === 'published' ? colors.accentPrimary : colors.backgroundSecondary,
        }}
        onPress={() => onTabChange('published')}
      >
        <Text
          size="sm"
          weight="semibold"
          style={{
            color: activeTab === 'published' ? '#FFFFFF' : colors.textSecondary,
            textAlign: 'center',
          }}
        >
          published ({publishedCount})
        </Text>
      </TouchableOpacity>
    </View>
  );
}
