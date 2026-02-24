import { View, TouchableOpacity } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';

type FeedTab = 'following' | 'foryou';

interface FeedTabsProps {
  activeTab: FeedTab;
  onTabChange: (tab: FeedTab) => void;
  isOverlay?: boolean;
}

export function FeedTabs({ activeTab, onTabChange, isOverlay }: FeedTabsProps) {
  const { colors } = useTheme();

  return (
    <View style={{
      flexDirection: 'row',
      borderBottomWidth: isOverlay ? 0 : 1,
      borderBottomColor: colors.border,
      justifyContent: isOverlay ? 'flex-start' : 'center',
      gap: isOverlay ? 20 : 0,
    }}>
      <TouchableOpacity
        style={{
          paddingVertical: 12,
          paddingHorizontal: isOverlay ? 4 : 0,
          flex: isOverlay ? 0 : 1,
          alignItems: 'center',
          borderBottomWidth: activeTab === 'following' ? 2 : 0,
          borderBottomColor: isOverlay ? '#FFFFFF' : colors.accentPrimary,
        }}
        onPress={() => onTabChange('following')}
        activeOpacity={0.7}
      >
        <Text
          size="base"
          weight={activeTab === 'following' ? 'bold' : 'regular'}
          style={{
            color: isOverlay
              ? (activeTab === 'following' ? '#FFFFFF' : 'rgba(255,255,255,0.6)')
              : (activeTab === 'following' ? colors.text : colors.textSecondary)
          }}
        >
          following
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={{
          paddingVertical: 12,
          paddingHorizontal: isOverlay ? 4 : 0,
          flex: isOverlay ? 0 : 1,
          alignItems: 'center',
          borderBottomWidth: activeTab === 'foryou' ? 2 : 0,
          borderBottomColor: isOverlay ? '#FFFFFF' : colors.accentPrimary,
        }}
        onPress={() => onTabChange('foryou')}
        activeOpacity={0.7}
      >
        <Text
          size="base"
          weight={activeTab === 'foryou' ? 'bold' : 'regular'}
          style={{
            color: isOverlay
              ? (activeTab === 'foryou' ? '#FFFFFF' : 'rgba(255,255,255,0.6)')
              : (activeTab === 'foryou' ? colors.text : colors.textSecondary)
          }}
        >
          for you
        </Text>
      </TouchableOpacity>
    </View>
  );
}







