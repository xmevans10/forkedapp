import { StyleSheet, Text } from 'react-native';

import { getPublicEnv } from '@/config/env';
import { Screen } from '@/ui/components/Screen';
import { spacing, typography, useTheme } from '@/ui/theme';

export default function MissingConfigScreen() {
  const env = getPublicEnv();
  const theme = useTheme();

  return (
    <Screen>
      <Text style={[styles.title, { color: theme.text }]}>Missing configuration</Text>
      <Text style={[styles.body, { color: theme.textSecondary }]}>
        Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.
      </Text>
      <Text style={[styles.mono, { color: theme.textTertiary }]}>
        {env.ok ? 'Config looks set (unexpected).' : env.error}
      </Text>
      <Text style={[styles.body, { color: theme.textSecondary }]}>
        See apps/mobile/.env.example for the required variables.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    ...typography.h2,
  },
  body: {
    ...typography.body,
  },
  mono: {
    fontSize: 12,
    fontFamily: 'Menlo',
    marginTop: spacing.xs,
  },
});
