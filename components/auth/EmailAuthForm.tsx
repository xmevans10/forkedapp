import React, { useState } from 'react';
import { View, TextInput, TouchableOpacity, Alert, StyleSheet, ActivityIndicator } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores';
import { resetPassword } from '@services/auth';
import { logTelemetry } from '@utils/telemetry';

interface EmailAuthFormProps {
  onSuccess?: () => void;
}

type AuthMode = 'signin' | 'signup';

export const EmailAuthForm: React.FC<EmailAuthFormProps> = ({ onSuccess }) => {
  const { colors } = useTheme();
  const { signIn, signUp, isLoading } = useAuthStore();
  
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  // Validation errors
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [usernameError, setUsernameError] = useState('');
  const [confirmPasswordError, setConfirmPasswordError] = useState('');
  const [isResettingPassword, setIsResettingPassword] = useState(false);

  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email) {
      setEmailError('Email is required');
      return false;
    }
    if (!emailRegex.test(email)) {
      setEmailError('Invalid email address');
      return false;
    }
    setEmailError('');
    return true;
  };

  const validatePassword = (password: string): boolean => {
    if (!password) {
      setPasswordError('Password is required');
      return false;
    }
    if (mode === 'signup' && password.length < 6) {
      setPasswordError('Password must be at least 6 characters');
      return false;
    }
    setPasswordError('');
    return true;
  };

  const validateUsername = (username: string): boolean => {
    if (mode === 'signin') return true;
    
    const usernameRegex = /^[a-zA-Z0-9_]{3,20}$/;
    if (!username) {
      setUsernameError('Username is required');
      return false;
    }
    if (!usernameRegex.test(username)) {
      setUsernameError('Username must be 3-20 alphanumeric characters');
      return false;
    }
    setUsernameError('');
    return true;
  };

  const validateConfirmPassword = (confirmPassword: string, password: string): boolean => {
    if (mode === 'signin') return true;
    
    if (!confirmPassword) {
      setConfirmPasswordError('Please confirm your password');
      return false;
    }
    if (confirmPassword !== password) {
      setConfirmPasswordError('Passwords do not match');
      return false;
    }
    setConfirmPasswordError('');
    return true;
  };

  const handleSubmit = async () => {
    // Validate fields
    const isEmailValid = validateEmail(email);
    const isPasswordValid = validatePassword(password);
    const isUsernameValid = validateUsername(username);
    const isConfirmPasswordValid = validateConfirmPassword(confirmPassword, password);

    if (!isEmailValid || !isPasswordValid || !isUsernameValid || !isConfirmPasswordValid) {
      return;
    }

    if (mode === 'signup') {
      const { error } = await signUp(email, password, username);
      
      if (error) {
        if (error.message.includes('already registered')) {
          setEmailError('This email is already registered');
        } else if (error.message.includes('username')) {
          setUsernameError('This username is already taken');
        } else {
          Alert.alert('Signup Error', error.message);
        }
      } else {
        Alert.alert(
          'Success!',
          'Your account has been created.',
          [{ text: 'OK', onPress: onSuccess }]
        );
      }
    } else {
      const { error } = await signIn(email, password);
      
      if (error) {
        if (error.message.includes('Invalid login credentials')) {
          Alert.alert('Login Error', 'Invalid email or password');
        } else {
          Alert.alert('Login Error', error.message);
        }
      } else {
        onSuccess?.();
      }
    }
  };

  const toggleMode = () => {
    setMode(mode === 'signin' ? 'signup' : 'signin');
    // Clear errors when switching modes
    setEmailError('');
    setPasswordError('');
    setUsernameError('');
    setConfirmPasswordError('');
  };

  const handlePasswordReset = async () => {
    if (mode !== 'signin') {
      setMode('signin');
    }

    if (!validateEmail(email)) {
      return;
    }

    try {
      setIsResettingPassword(true);
      const normalizedEmail = email.trim().toLowerCase();
      const { error } = await resetPassword(normalizedEmail);

      const emailDomain = normalizedEmail.split('@')[1] || 'unknown';

      if (error) {
        logTelemetry('password_reset_error', {
          emailDomain,
          message: error.message,
        });
        Alert.alert(
          'Reset Failed',
          'We could not send a reset link. Please double-check your email or try again later.'
        );
      } else {
        logTelemetry('password_reset_request', {
          emailDomain,
          method: 'email',
        });
        Alert.alert(
          'Password Reset Sent',
          `Check ${normalizedEmail} for a link to reset your password. The link will open this app to finish the process.`
        );
      }
    } catch (error) {
      console.error('Password reset request failed:', error);
      Alert.alert(
        'Reset Failed',
        'Something went wrong while requesting a reset link. Please try again.'
      );
    } finally {
      setIsResettingPassword(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Mode Toggle */}
      <View style={styles.toggleContainer}>
        <TouchableOpacity
          onPress={() => setMode('signin')}
          style={[
            styles.toggleButton,
            {
              backgroundColor: mode === 'signin' ? colors.accentPrimary : 'transparent',
            },
          ]}
          activeOpacity={0.7}
        >
          <Text
            weight="semibold"
            style={[
              styles.toggleText,
              { color: mode === 'signin' ? '#FFFFFF' : colors.textSecondary },
            ]}
          >
            Sign In
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setMode('signup')}
          style={[
            styles.toggleButton,
            {
              backgroundColor: mode === 'signup' ? colors.accentPrimary : 'transparent',
            },
          ]}
          activeOpacity={0.7}
        >
          <Text
            weight="semibold"
            style={[
              styles.toggleText,
              { color: mode === 'signup' ? '#FFFFFF' : colors.textSecondary },
            ]}
          >
            Sign Up
          </Text>
        </TouchableOpacity>
      </View>

      {/* Email Input */}
      <View style={styles.inputContainer}>
        <Text weight="bold" style={[styles.label, { color: colors.text }]}>
          Email
        </Text>
        <TextInput
          placeholder="you@example.com"
          value={email}
          onChangeText={setEmail}
          onBlur={() => validateEmail(email)}
          autoCapitalize="none"
          keyboardType="email-address"
          style={[
            styles.input,
            {
              backgroundColor: colors.backgroundSecondary,
              color: colors.text,
              borderColor: emailError ? colors.error : 'transparent',
            },
          ]}
          placeholderTextColor={colors.textTertiary}
        />
        {emailError ? (
          <Text size="sm" style={[styles.errorText, { color: colors.error }]}>
            {emailError}
          </Text>
        ) : null}
      </View>

      {/* Username Input (signup only) */}
      {mode === 'signup' && (
        <View style={styles.inputContainer}>
          <Text weight="bold" style={[styles.label, { color: colors.text }]}>
            Username
          </Text>
          <TextInput
            placeholder="johndoe"
            value={username}
            onChangeText={setUsername}
            onBlur={() => validateUsername(username)}
            autoCapitalize="none"
            style={[
              styles.input,
              {
                backgroundColor: colors.backgroundSecondary,
                color: colors.text,
                borderColor: usernameError ? colors.error : 'transparent',
              },
            ]}
            placeholderTextColor={colors.textTertiary}
          />
          {usernameError ? (
            <Text size="sm" style={[styles.errorText, { color: colors.error }]}>
              {usernameError}
            </Text>
          ) : null}
        </View>
      )}

      {/* Password Input */}
      <View style={styles.inputContainer}>
        <Text weight="bold" style={[styles.label, { color: colors.text }]}>
          Password
        </Text>
        <TextInput
          placeholder={mode === 'signup' ? 'Min 6 characters' : 'Enter your password'}
          value={password}
          onChangeText={setPassword}
          onBlur={() => validatePassword(password)}
          secureTextEntry
          autoCapitalize="none"
          style={[
            styles.input,
            {
              backgroundColor: colors.backgroundSecondary,
              color: colors.text,
              borderColor: passwordError ? colors.error : 'transparent',
            },
          ]}
          placeholderTextColor={colors.textTertiary}
        />
        {passwordError ? (
          <Text size="sm" style={[styles.errorText, { color: colors.error }]}>
            {passwordError}
          </Text>
        ) : null}
        {mode === 'signin' && (
          <TouchableOpacity
            onPress={handlePasswordReset}
            style={styles.forgotPasswordButton}
            activeOpacity={0.7}
            disabled={isLoading || isResettingPassword}
          >
            {isResettingPassword ? (
              <ActivityIndicator size="small" color={colors.accentPrimary} />
            ) : (
              <Text size="xs" weight="semibold" style={{ color: colors.accentPrimary }}>
                Forgot password?
              </Text>
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* Confirm Password Input (signup only) */}
      {mode === 'signup' && (
        <View style={styles.inputContainer}>
          <Text weight="bold" style={[styles.label, { color: colors.text }]}>
            Confirm Password
          </Text>
          <TextInput
            placeholder="Re-enter your password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            onBlur={() => validateConfirmPassword(confirmPassword, password)}
            secureTextEntry
            autoCapitalize="none"
            style={[
              styles.input,
              {
                backgroundColor: colors.backgroundSecondary,
                color: colors.text,
                borderColor: confirmPasswordError ? colors.error : 'transparent',
              },
            ]}
            placeholderTextColor={colors.textTertiary}
          />
          {confirmPasswordError ? (
            <Text size="sm" style={[styles.errorText, { color: colors.error }]}>
              {confirmPasswordError}
            </Text>
          ) : null}
        </View>
      )}

      {/* Submit Button */}
      <TouchableOpacity
        onPress={handleSubmit}
        disabled={isLoading}
        style={[
          styles.submitButton,
          {
            backgroundColor: colors.accentPrimary,
            opacity: isLoading ? 0.7 : 1,
          },
        ]}
        activeOpacity={0.8}
      >
        <Text weight="bold" style={styles.submitButtonText}>
          {isLoading
            ? mode === 'signup'
              ? 'Creating account...'
              : 'Signing in...'
            : mode === 'signup'
            ? 'Create Account'
            : 'Sign In'}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  toggleContainer: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.08)',
    marginBottom: 24,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  toggleText: {
    fontSize: 15,
  },
  inputContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    marginBottom: 8,
  },
  input: {
    fontSize: 16,
    paddingHorizontal: 16,
    paddingVertical: 17,
    borderRadius: 12,
    borderWidth: 1,
  },
  errorText: {
    marginTop: 4,
  },
  forgotPasswordButton: {
    marginTop: 8,
    alignSelf: 'flex-end',
  },
  submitButton: {
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
  },
});
