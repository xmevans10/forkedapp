import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';

import { useAuth } from '@/features/auth/AuthProvider';
import { getErrorMessage } from '@/lib/errors';
import { Button } from '@/ui/components/Button';
import { Screen } from '@/ui/components/Screen';
import { TextField } from '@/ui/components/TextField';
import { spacing, typography, useTheme } from '@/ui/theme';

export default function SignUpScreen() {
  const { signUpWithPassword } = useAuth();
  const theme = useTheme();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const onSignUp = async () => {
    setBusy(true);
    try {
      await signUpWithPassword(email.trim(), password);
      Alert.alert('Account created', 'You can now sign in.');
    } catch (e: unknown) {
      Alert.alert('Sign up failed', getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Text style={[styles.title, { color: theme.text }]}>Create account</Text>
      <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
        Use email/password for now (Apple sign-in available on iOS).
      </Text>

      <View style={styles.form}>
        <TextField
          label="Email"
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <TextField
          label="Password"
          value={password}
          onChangeText={setPassword}
          placeholder="At least 8 characters"
          secureTextEntry
          autoCapitalize="none"
        />

        <Button title={busy ? 'Creating…' : 'Create account'} onPress={onSignUp} disabled={busy} />

        <Text style={[styles.footer, { color: theme.textSecondary }]}>
          Already have an account? <Link href="/(auth)/sign-in">Sign in</Link>
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  subtitle: {
    ...typography.body,
    marginTop: spacing.sm,
  },
  form: {
    marginTop: spacing.xl,
    gap: spacing.md,
  },
  footer: {
    marginTop: spacing.sm,
  },
});
