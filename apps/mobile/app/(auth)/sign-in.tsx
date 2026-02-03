import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';

import { useAuth } from '@/features/auth/AuthProvider';
import { getErrorMessage } from '@/lib/errors';
import { Button } from '@/ui/components/Button';
import { Screen } from '@/ui/components/Screen';
import { TextField } from '@/ui/components/TextField';
import { spacing, typography, useTheme } from '@/ui/theme';

export default function SignInScreen() {
  const { signInWithPassword, signInWithApple } = useAuth();
  const theme = useTheme();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

	  const onEmailSignIn = async () => {
	    setBusy(true);
	    try {
	      await signInWithPassword(email.trim(), password);
	    } catch (e: unknown) {
	      Alert.alert('Sign in failed', getErrorMessage(e));
	    } finally {
	      setBusy(false);
	    }
	  };

	  const onApple = async () => {
	    setBusy(true);
	    try {
	      await signInWithApple();
	    } catch (e: unknown) {
	      Alert.alert('Apple Sign In failed', getErrorMessage(e));
	    } finally {
	      setBusy(false);
	    }
	  };

  return (
    <Screen>
      <Text style={[styles.title, { color: theme.text }]}>Forked</Text>
      <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
        Sign in to generate and save recipes.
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
          placeholder="••••••••"
          secureTextEntry
          autoCapitalize="none"
        />

        <Button title={busy ? 'Signing in…' : 'Sign in'} onPress={onEmailSignIn} disabled={busy} />
        <Button title="Continue with Apple" onPress={onApple} disabled={busy} variant="secondary" />

        <Text style={[styles.footer, { color: theme.textSecondary }]}>
          New here? <Link href="/(auth)/sign-up">Create an account</Link>
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 36,
    fontWeight: '800',
    letterSpacing: -0.4,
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
