import { Alert, StyleSheet, Text } from 'react-native';
import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';

import { useAuth } from '@/features/auth/AuthProvider';
import { getErrorMessage } from '@/lib/errors';
import { Button } from '@/ui/components/Button';
import { Screen } from '@/ui/components/Screen';
import { getSupabaseClient } from '@/services/supabase';
import { log } from '@/lib/logger';
import { spacing, typography, useTheme } from '@/ui/theme';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const theme = useTheme();
  const [tier, setTier] = useState<string>('—');

  const onSignOut = async () => {
    try {
      await signOut();
    } catch (e: unknown) {
      Alert.alert('Sign out failed', getErrorMessage(e));
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!user) return;
      try {
        const supabase = getSupabaseClient();
        const { data, error } = await supabase
          .from('user_entitlements')
          .select('tier')
          .eq('user_id', user.id)
          .maybeSingle();

        if (error && error.code !== 'PGRST116') throw error;
        if (!cancelled) setTier(data?.tier ?? 'free');
      } catch (e: unknown) {
        log.warn('Failed to load entitlements', { message: getErrorMessage(e) });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user]);

  return (
    <Screen>
      <Text style={[styles.title, { color: theme.text }]}>Profile</Text>
      <Text style={[styles.body, { color: theme.textSecondary }]}>User: {user?.email ?? user?.id}</Text>
      <Text style={[styles.body, { color: theme.textSecondary }]}>Tier: {tier}</Text>
      <Button title="Upgrade" onPress={() => router.push('/paywall')} />
      <Button title="Sign out" onPress={onSignOut} variant="secondary" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    ...typography.title,
  },
  body: {
    ...typography.body,
    marginTop: spacing.xs,
  },
});
