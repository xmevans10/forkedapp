import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { spacing } from '@constants';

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
    <View style={styles.container}>
      <TouchableOpacity
        style={[
          styles.tab,
          {
            backgroundColor: activeTab === 'drafts' ? colors.accentPrimary : 'transparent',
            borderColor: activeTab === 'drafts' ? colors.accentPrimary : colors.border,
          },
        ]}
        onPress={() => onTabChange('drafts')}
        activeOpacity={0.7}
      >
        <Text
          size="base"
          weight={activeTab === 'drafts' ? 'semibold' : 'medium'}
          style={{
            color: activeTab === 'drafts' ? '#FFFFFF' : colors.textSecondary,
            textAlign: 'center',
          }}
        >
          drafts
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.tab,
          {
            backgroundColor: activeTab === 'saved' ? colors.accentPrimary : 'transparent',
            borderColor: activeTab === 'saved' ? colors.accentPrimary : colors.border,
          },
        ]}
        onPress={() => onTabChange('saved')}
        activeOpacity={0.7}
      >
        <Text
          size="base"
          weight={activeTab === 'saved' ? 'semibold' : 'medium'}
          style={{
            color: activeTab === 'saved' ? '#FFFFFF' : colors.textSecondary,
            textAlign: 'center',
          }}
        >
          saved
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

