import { View, StyleSheet } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { spacing } from '@constants';

interface CookbookHeaderProps {
  onSearchPress?: () => void;
}

export function CookbookHeader(_props: CookbookHeaderProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.container}>
      <Text size="xxl" weight="bold" style={{ color: colors.text }}>
        my cookbook
      </Text>
      <View style={[styles.divider, { backgroundColor: colors.border }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  divider: {
    height: 1,
    marginTop: spacing.sm,
    opacity: 0.3,
  },
});

