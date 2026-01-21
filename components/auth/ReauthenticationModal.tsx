import { useState, useEffect } from 'react';
import {
  View,
  Modal,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import { requestReauthentication, verifyReauthentication } from '@services/auth';
import { useAuthStore } from '@stores';

interface ReauthenticationModalProps {
  visible: boolean;
  onSuccess: () => void;
  onCancel: () => void;
  title?: string;
  description?: string;
}

export function ReauthenticationModal({
  visible,
  onSuccess,
  onCancel,
  title = 'Verify your identity',
  description = 'For your security, please enter the verification code sent to your email.',
}: ReauthenticationModalProps) {
  const { colors } = useTheme();
  const { session } = useAuthStore();
  const [otpCode, setOtpCode] = useState('');
  const [error, setError] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [isSendingCode, setIsSendingCode] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Mask email for display
  const getMaskedEmail = (): string => {
    const email = session?.user?.email;
    if (!email) return 'your email';
    const [localPart, domain] = email.split('@');
    if (localPart.length <= 2) return email;
    return `${localPart.slice(0, 2)}${'*'.repeat(localPart.length - 2)}@${domain}`;
  };

  // Send initial code when modal opens
  useEffect(() => {
    if (visible && !codeSent) {
      handleSendCode();
    }
  }, [visible]);

  // Countdown timer for resend cooldown
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [resendCooldown]);

  // Reset state when modal closes
  useEffect(() => {
    if (!visible) {
      setOtpCode('');
      setError('');
      setCodeSent(false);
      setResendCooldown(0);
    }
  }, [visible]);

  const handleSendCode = async () => {
    setIsSendingCode(true);
    setError('');
    try {
      const { error } = await requestReauthentication();
      if (error) {
        setError(error.message || 'Failed to send verification code');
      } else {
        setCodeSent(true);
        setResendCooldown(60); // 60 second cooldown
      }
    } catch (err) {
      setError('Failed to send verification code. Please try again.');
    } finally {
      setIsSendingCode(false);
    }
  };

  const handleVerify = async () => {
    if (!otpCode || otpCode.length !== 6) {
      setError('Please enter the 6-digit code');
      return;
    }

    setIsVerifying(true);
    setError('');
    try {
      const { error } = await verifyReauthentication(otpCode.trim());
      if (error) {
        setError(error.message || 'Invalid code. Please try again.');
      } else {
        onSuccess();
      }
    } catch (err) {
      setError('Failed to verify code. Please try again.');
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.overlay}
      >
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onCancel}
        />
        <View style={[styles.container, { backgroundColor: colors.background }]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={[styles.iconContainer, { backgroundColor: colors.accentPrimary + '20' }]}>
              <Ionicons name="shield-checkmark" size={32} color={colors.accentPrimary} />
            </View>
            <Text size="xl" weight="bold" style={[styles.title, { color: colors.text }]}>
              {title}
            </Text>
            <Text size="sm" style={[styles.description, { color: colors.textSecondary }]}>
              {description}
            </Text>
            <Text size="xs" style={[styles.emailText, { color: colors.textTertiary }]}>
              Code sent to {getMaskedEmail()}
            </Text>
          </View>

          {/* OTP Input */}
          <View style={styles.inputContainer}>
            <TextInput
              style={[
                styles.otpInput,
                {
                  backgroundColor: colors.backgroundSecondary,
                  color: colors.text,
                  borderColor: error ? colors.error : colors.border,
                },
              ]}
              value={otpCode}
              onChangeText={(text) => {
                const digitsOnly = text.replace(/[^0-9]/g, '').slice(0, 6);
                setOtpCode(digitsOnly);
                setError('');
              }}
              placeholder="000000"
              placeholderTextColor={colors.textTertiary}
              keyboardType="number-pad"
              maxLength={6}
              editable={!isVerifying && codeSent}
              autoFocus={codeSent}
            />
            {error ? (
              <Text size="sm" style={[styles.errorText, { color: colors.error }]}>
                {error}
              </Text>
            ) : null}
          </View>

          {/* Resend Code */}
          <TouchableOpacity
            onPress={handleSendCode}
            disabled={resendCooldown > 0 || isSendingCode}
            style={styles.resendButton}
            activeOpacity={0.7}
          >
            {isSendingCode ? (
              <ActivityIndicator size="small" color={colors.accentPrimary} />
            ) : (
              <Text
                size="sm"
                weight="semibold"
                style={{
                  color: resendCooldown > 0 ? colors.textTertiary : colors.accentPrimary,
                }}
              >
                {resendCooldown > 0
                  ? `Resend code in ${resendCooldown}s`
                  : 'Resend code'}
              </Text>
            )}
          </TouchableOpacity>

          {/* Action Buttons */}
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              onPress={onCancel}
              style={[
                styles.button,
                styles.cancelButton,
                { backgroundColor: colors.backgroundSecondary },
              ]}
              activeOpacity={0.7}
            >
              <Text size="base" weight="semibold" style={{ color: colors.text }}>
                Cancel
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleVerify}
              disabled={!codeSent || isVerifying || otpCode.length !== 6}
              style={[
                styles.button,
                styles.verifyButton,
                {
                  backgroundColor:
                    !codeSent || isVerifying || otpCode.length !== 6
                      ? colors.surfaceAlt
                      : colors.accentPrimary,
                },
              ]}
              activeOpacity={0.7}
            >
              {isVerifying ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text size="base" weight="semibold" style={{ color: '#FFFFFF' }}>
                  Verify
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  container: {
    width: '85%',
    maxWidth: 400,
    borderRadius: 20,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    marginBottom: 8,
    textAlign: 'center',
  },
  description: {
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 8,
  },
  emailText: {
    textAlign: 'center',
  },
  inputContainer: {
    marginBottom: 16,
  },
  otpInput: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    letterSpacing: 12,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 2,
  },
  errorText: {
    marginTop: 8,
    textAlign: 'center',
  },
  resendButton: {
    alignItems: 'center',
    paddingVertical: 8,
    marginBottom: 24,
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {},
  verifyButton: {},
});
