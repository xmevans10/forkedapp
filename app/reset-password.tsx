import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { useURL } from 'expo-linking';
import { Text } from '@components/base';
import { AuthBackground } from '@components/auth/auth-background';
import { useTheme } from '@contexts';
import { supabase } from '@services/supabase';
import { updatePassword } from '@services/auth';
import { logTelemetry } from '@utils/telemetry';

type ResetStatus = 'checking' | 'ready' | 'error';

interface TokenBundle {
  accessToken: string;
  refreshToken: string;
}

const sanitizePassword = (value: string) => value.trim();

export default function ResetPasswordScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const incomingUrl = useURL();

  const [status, setStatus] = useState<ResetStatus>('checking');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [tokens, setTokens] = useState<TokenBundle | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const parseUrl = useCallback((url: string | null | undefined): TokenBundle | null => {
    if (!url) {
      return null;
    }

    const fragmentIndex = url.indexOf('#');
    const queryString =
      fragmentIndex >= 0 ? url.substring(fragmentIndex + 1) : url.split('?')[1] ?? '';

    if (!queryString) {
      return null;
    }

    const params = new URLSearchParams(queryString);
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');
    const type = params.get('type');

    if (!accessToken || !refreshToken || type !== 'recovery') {
      return null;
    }

    return { accessToken, refreshToken };
  }, []);

  const ensureSession = useCallback(
    async (bundle: TokenBundle) => {
      try {
        setStatus('checking');
        const { error } = await supabase.auth.setSession({
          access_token: bundle.accessToken,
          refresh_token: bundle.refreshToken,
        });

        if (error) {
          console.error('Failed to set Supabase session for recovery:', error);
          setErrorMessage(
            'we could not validate your reset link. please request a new password reset email.'
          );
          setStatus('error');
          return;
        }

        setStatus('ready');
      } catch (error) {
        console.error('Unexpected recovery error:', error);
        setErrorMessage('something went wrong while preparing your reset flow. please try again.');
        setStatus('error');
      }
    },
    []
  );

  // Resolve the very first URL (cold start)
  useEffect(() => {
    const resolveInitialUrl = async () => {
      const initialUrl = await Linking.getInitialURL();
      const parsed = parseUrl(initialUrl);
      if (parsed) {
        setTokens(parsed);
        await ensureSession(parsed);
        return;
      }

      // If no tokens available, show error after slight delay to allow useURL to update
      setTimeout(() => {
        setStatus((current) => (current === 'checking' ? 'error' : current));
        setErrorMessage(
          'this reset link is invalid or has expired. please request a new password reset email.'
        );
      }, 500);
    };

    resolveInitialUrl();
  }, [ensureSession, parseUrl]);

  // Handle subsequent URL updates (e.g., when the app is already open)
  useEffect(() => {
    if (!incomingUrl) {
      return;
    }
    const parsed = parseUrl(incomingUrl);
    if (parsed) {
      setTokens(parsed);
      ensureSession(parsed);
    }
  }, [incomingUrl, ensureSession, parseUrl]);

  const passwordMismatch = useMemo(
    () => sanitizePassword(password) !== sanitizePassword(confirmPassword),
    [password, confirmPassword]
  );

  const handleSubmit = async () => {
    const cleanPassword = sanitizePassword(password);
    const cleanConfirm = sanitizePassword(confirmPassword);

    if (!cleanPassword || cleanPassword.length < 6) {
      Alert.alert('invalid password', 'please choose a password with at least 6 characters.');
      return;
    }

    if (cleanPassword !== cleanConfirm) {
      Alert.alert('passwords do not match', 'make sure both password fields match exactly.');
      return;
    }

    try {
      setIsSubmitting(true);
      const { error } = await updatePassword(cleanPassword);
      if (error) {
        console.error('Failed to update password:', error);
        Alert.alert(
          'update failed',
          'we could not update your password. please try the link again or request a new email.'
        );
        return;
      }

      logTelemetry('password_reset_complete', {
        method: 'email',
      });

      Alert.alert('success', 'your password has been updated. please sign in with the new password.', [
        {
          text: 'continue to sign in',
          onPress: () => router.replace('/auth'),
        },
      ]);

      await supabase.auth.signOut();
    } catch (error) {
      console.error('Unexpected password reset completion error:', error);
      Alert.alert('update failed', 'something went wrong while updating your password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthBackground>
      <SafeAreaView style={styles.container}>
        <View style={styles.content}>
          <Text size="xl" weight="bold" style={[styles.title, { color: colors.text }]}>
            reset your password
          </Text>
          <Text size="sm" style={[styles.subtitle, { color: colors.textSecondary }]}>
            choose a new password to regain access to your account.
          </Text>

          {status === 'checking' && (
            <View style={styles.statusContainer}>
              <ActivityIndicator size="large" color={colors.accentPrimary} />
              <Text size="sm" style={[styles.statusText, { color: colors.textSecondary }]}>
                validating your reset link…
              </Text>
            </View>
          )}

          {status === 'error' && (
            <View style={[styles.statusContainer, styles.errorState]}>
              <Text size="sm" style={{ color: colors.error, textAlign: 'center' }}>
                {errorMessage ||
                  'we could not validate this reset link. please request a new email from the sign-in screen.'}
              </Text>
              <TouchableOpacity
                style={[styles.secondaryButton, { borderColor: colors.border }]}
                onPress={() => router.replace('/auth')}
              >
                <Text size="sm" weight="semibold" style={{ color: colors.text }}>
                  back to sign in
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {status === 'ready' && (
            <>
              <View style={styles.inputGroup}>
                <Text weight="bold" style={[styles.label, { color: colors.text }]}>
                  new password
                </Text>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  placeholder="enter a new password"
                  placeholderTextColor={colors.textTertiary}
                  autoCapitalize="none"
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.backgroundSecondary,
                      color: colors.text,
                      borderColor: passwordMismatch && confirmPassword ? colors.error : 'transparent',
                    },
                  ]}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text weight="bold" style={[styles.label, { color: colors.text }]}>
                  confirm password
                </Text>
                <TextInput
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry
                  placeholder="re-enter new password"
                  placeholderTextColor={colors.textTertiary}
                  autoCapitalize="none"
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.backgroundSecondary,
                      color: colors.text,
                      borderColor: passwordMismatch && confirmPassword ? colors.error : 'transparent',
                    },
                  ]}
                />
                {passwordMismatch && confirmPassword ? (
                  <Text size="xs" style={[styles.errorCopy, { color: colors.error }]}>
                    passwords do not match.
                  </Text>
                ) : null}
              </View>

              <TouchableOpacity
                onPress={handleSubmit}
                style={[
                  styles.primaryButton,
                  {
                    backgroundColor: colors.accentPrimary,
                    opacity: isSubmitting ? 0.7 : 1,
                  },
                ]}
                activeOpacity={0.8}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color={colors.background} />
                ) : (
                  <Text weight="bold" style={styles.primaryButtonText}>
                    update password
                  </Text>
                )}
              </TouchableOpacity>
            </>
          )}

          <TouchableOpacity
            style={styles.supportLink}
            onPress={() => router.push('/settings/support')}
            activeOpacity={0.7}
          >
            <Text size="xs" style={{ color: colors.textSecondary }}>
              need more help? contact support.
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </AuthBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 48,
  },
  title: {
    marginBottom: 8,
  },
  subtitle: {
    marginBottom: 32,
  },
  statusContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 24,
  },
  statusText: {
    textAlign: 'center',
  },
  errorState: {
    paddingHorizontal: 12,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    marginBottom: 8,
  },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 17,
    fontSize: 16,
  },
  errorCopy: {
    marginTop: 6,
  },
  primaryButton: {
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
  },
  secondaryButton: {
    marginTop: 16,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 18,
  },
  supportLink: {
    marginTop: 'auto',
    alignItems: 'center',
    paddingVertical: 16,
  },
});
