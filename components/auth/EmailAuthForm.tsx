import React, { useState } from 'react';
import { View, TextInput, TouchableOpacity, Alert, StyleSheet, ActivityIndicator } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores';
import { resetPassword, sendOTP, verifyOTP } from '@services/auth';
import { logTelemetry } from '@utils/telemetry';

interface EmailAuthFormProps {
  onSuccess?: (mode: 'signin' | 'signup') => void;
}

type AuthMode = 'signin' | 'signup' | 'otp';

export const EmailAuthForm: React.FC<EmailAuthFormProps> = ({ onSuccess }) => {
  const { colors } = useTheme();
  const { signIn, signUp, isLoading } = useAuthStore();
  
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  
  // Validation errors
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmPasswordError, setConfirmPasswordError] = useState('');
  const [otpError, setOtpError] = useState('');
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [isSendingOTP, setIsSendingOTP] = useState(false);
  const [isVerifyingOTP, setIsVerifyingOTP] = useState(false);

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

  const validateUsername = () => true; // Username no longer required during signup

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
    // Handle OTP mode
    if (mode === 'otp') {
      if (!otpSent) {
        // Send OTP
        const isEmailValid = validateEmail(email);
        if (!isEmailValid) return;

        setIsSendingOTP(true);
        try {
          const normalizedEmail = email.trim().toLowerCase();
          const { error } = await sendOTP(normalizedEmail);

          if (error) {
            Alert.alert('Error', error.message || 'Failed to send code. Please try again.');
            logTelemetry('otp_send_error', { emailDomain: normalizedEmail.split('@')[1] });
          } else {
            setOtpSent(true);
            setOtpCode('');
            logTelemetry('otp_send_success', { emailDomain: normalizedEmail.split('@')[1] });
          }
        } catch (error) {
          console.error('Send OTP error:', error);
          Alert.alert('Error', 'Failed to send code. Please try again.');
        } finally {
          setIsSendingOTP(false);
        }
      } else {
        // Verify OTP
        if (!otpCode || otpCode.length < 6) {
          setOtpError('Please enter the 6-digit code');
          return;
        }

        setIsVerifyingOTP(true);
        try {
          const normalizedEmail = email.trim().toLowerCase();
          const { user, error } = await verifyOTP(normalizedEmail, otpCode.trim());

          if (error) {
            setOtpError(error.message || 'Invalid code. Please try again.');
            logTelemetry('otp_verify_error', { emailDomain: normalizedEmail.split('@')[1] });
          } else if (user) {
            logTelemetry('otp_verify_success', { emailDomain: normalizedEmail.split('@')[1] });
            onSuccess?.('signin');
          }
        } catch (error) {
          console.error('Verify OTP error:', error);
          setOtpError('Failed to verify code. Please try again.');
        } finally {
          setIsVerifyingOTP(false);
        }
      }
      return;
    }

    // Validate fields for password-based auth
    const isEmailValid = validateEmail(email);
    const isPasswordValid = validatePassword(password);
    const isUsernameValid = validateUsername();
    const isConfirmPasswordValid = validateConfirmPassword(confirmPassword, password);

    if (!isEmailValid || !isPasswordValid || !isUsernameValid || !isConfirmPasswordValid) {
      return;
    }

    if (mode === 'signup') {
      const { error } = await signUp(email, password);
      
      if (error) {
        if (error.message.includes('already registered')) {
          setEmailError('This email is already registered');
        } else {
          Alert.alert('Signup Error', error.message);
        }
      } else {
        Alert.alert(
          'Success!',
          'Your account has been created.',
          [{ text: 'OK', onPress: () => onSuccess?.('signup') }]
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
        onSuccess?.('signin');
      }
    }
  };

  const toggleMode = () => {
    if (mode === 'otp') {
      setMode('signin');
    } else {
      setMode(mode === 'signin' ? 'signup' : 'signin');
    }
    // Clear errors when switching modes
    setEmailError('');
    setPasswordError('');
    setConfirmPasswordError('');
    setOtpError('');
    setOtpSent(false);
    setOtpCode('');
  };

  const switchToOTP = () => {
    setMode('otp');
    setOtpSent(false);
    setOtpCode('');
    setOtpError('');
    setPasswordError('');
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
      {mode !== 'otp' && (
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
      )}

      {mode === 'otp' && (
        <View style={styles.otpHeader}>
          <Text weight="bold" style={[styles.otpTitle, { color: colors.text }]}>
            {otpSent ? 'Enter verification code' : 'Sign in with code'}
          </Text>
          <Text size="sm" style={[styles.otpSubtitle, { color: colors.textSecondary }]}>
            {otpSent
              ? `We sent a 6-digit code to ${email}`
              : `We'll send a code to your email`}
          </Text>
        </View>
      )}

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

      {/* Username is no longer collected during signup */}

      {/* OTP Code Input (shown when OTP is sent) */}
      {mode === 'otp' && otpSent && (
        <View style={styles.inputContainer}>
          <Text weight="bold" style={[styles.label, { color: colors.text }]}>
            Verification Code
          </Text>
          <TextInput
            placeholder="Enter 6-digit code"
            value={otpCode}
            onChangeText={(text) => {
              // Only allow digits and limit to 6 characters
              const digitsOnly = text.replace(/[^0-9]/g, '').slice(0, 6);
              setOtpCode(digitsOnly);
              setOtpError('');
            }}
            keyboardType="number-pad"
            maxLength={6}
            style={[
              styles.input,
              styles.otpInput,
              {
                backgroundColor: colors.backgroundSecondary,
                color: colors.text,
                borderColor: otpError ? colors.error : 'transparent',
              },
            ]}
            placeholderTextColor={colors.textTertiary}
            editable={!isVerifyingOTP}
          />
          {otpError ? (
            <Text size="sm" style={[styles.errorText, { color: colors.error }]}>
              {otpError}
            </Text>
          ) : null}
          <TouchableOpacity
            onPress={() => {
              setOtpSent(false);
              setOtpCode('');
              setOtpError('');
            }}
            style={styles.resendButton}
            activeOpacity={0.7}
          >
            <Text size="xs" weight="semibold" style={{ color: colors.accentPrimary }}>
              Change email or resend code
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Password Input (hidden in OTP mode) */}
      {mode !== 'otp' && (
        <View style={styles.inputContainer}>
          <Text weight="bold" style={[styles.label, { color: colors.text }]}>
            password
          </Text>
          <TextInput
            placeholder={mode === 'signup' ? 'min 6 characters' : 'enter your password'}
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
            <View style={styles.forgotPasswordRow}>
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
              <TouchableOpacity
                onPress={switchToOTP}
                style={styles.forgotPasswordButton}
                activeOpacity={0.7}
              >
                <Text size="xs" weight="semibold" style={{ color: colors.accentPrimary }}>
                  Use code instead
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {/* Confirm Password Input (signup only) */}
      {mode === 'signup' && (
        <View style={styles.inputContainer}>
          <Text weight="bold" style={[styles.label, { color: colors.text }]}>
            confirm password
          </Text>
          <TextInput
            placeholder="re-enter your password"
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
        disabled={isLoading || isSendingOTP || isVerifyingOTP}
        style={[
          styles.submitButton,
          {
            backgroundColor: colors.accentPrimary,
            opacity: isLoading || isSendingOTP || isVerifyingOTP ? 0.7 : 1,
          },
        ]}
        activeOpacity={0.8}
      >
        {isLoading || isSendingOTP || isVerifyingOTP ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <Text weight="bold" style={styles.submitButtonText}>
            {mode === 'otp'
              ? otpSent
                ? 'Verify Code'
                : 'Send Code'
              : mode === 'signup'
              ? 'Create Account'
              : 'Sign In'}
          </Text>
        )}
      </TouchableOpacity>

      {/* Back to password auth (shown in OTP mode) */}
      {mode === 'otp' && (
        <TouchableOpacity
          onPress={() => {
            setMode('signin');
            setOtpSent(false);
            setOtpCode('');
            setOtpError('');
          }}
          style={styles.backToPassword}
          activeOpacity={0.7}
        >
          <Text size="xs" weight="semibold" style={{ color: colors.accentPrimary }}>
            Use password instead
          </Text>
        </TouchableOpacity>
      )}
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
  forgotPasswordRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  forgotPasswordButton: {
    marginTop: 8,
  },
  resendButton: {
    marginTop: 8,
    alignSelf: 'flex-start',
  },
  backToPassword: {
    marginTop: 16,
    alignItems: 'center',
  },
  otpHeader: {
    marginBottom: 24,
    alignItems: 'center',
  },
  otpTitle: {
    fontSize: 20,
    marginBottom: 8,
  },
  otpSubtitle: {
    fontSize: 14,
    textAlign: 'center',
  },
  otpInput: {
    textAlign: 'center',
    fontSize: 24,
    letterSpacing: 8,
    fontWeight: 'bold',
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
