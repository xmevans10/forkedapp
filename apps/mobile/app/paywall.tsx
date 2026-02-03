import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useSuperwall } from 'expo-superwall';

import { getErrorMessage } from '@/lib/errors';
import { Button } from '@/ui/components/Button';
import { Screen } from '@/ui/components/Screen';
import { radius, spacing, typography, useTheme } from '@/ui/theme';

const UPGRADE_PLACEMENT = 'upgrade_pro';

export default function PaywallScreen() {
  const theme = useTheme();
  const [error, setError] = useState<string | null>(null);

  const { registerPlacement, isLoading } = useSuperwall((state) => ({
    registerPlacement: state.registerPlacement,
    isLoading: state.isLoading,
  }));

  const onUpgrade = async () => {
    setError(null);
    try {
      await registerPlacement(UPGRADE_PLACEMENT);
    } catch (e: unknown) {
      const message = getErrorMessage(e, 'Failed to show paywall');
      setError(message);
      Alert.alert('Paywall unavailable', message);
    }
  };

  return (
    <Screen>
      <Text style={[styles.title, { color: theme.text }]}>Upgrade</Text>
      <Text style={[styles.body, { color: theme.textSecondary }]}>
        Unlock Forked Pro: more generations, better images, and priority improvements.
      </Text>

      <View style={[styles.card, { borderColor: theme.borderLight, backgroundColor: theme.surface }]}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>Forked Pro</Text>
        <Text style={[styles.cardBody, { color: theme.textSecondary }]}>
          Subscription managed via Apple ID. Cancel anytime.
        </Text>

        <Button title={isLoading ? 'Loading…' : 'Upgrade to Pro'} onPress={onUpgrade} disabled={isLoading} />
      </View>

      {error ? <Text style={[styles.error, { color: theme.error }]}>{error}</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    ...typography.title,
  },
  body: {
    ...typography.body,
  },
  card: {
    marginTop: spacing.md,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  cardTitle: {
    ...typography.bodyStrong,
  },
  cardBody: {
    ...typography.body,
  },
  error: {
    marginTop: spacing.sm,
    fontWeight: '700',
  },
});
