import { View, ScrollView, TouchableOpacity, TextInput, StyleSheet, Alert, ActivityIndicator, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@components/base';
import { ReauthenticationModal } from '@components/auth';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState, useEffect } from 'react';
import { updatePassword } from '@services/auth';
import { 
  isBiometricAvailable, 
  isBiometricEnabled, 
  setBiometricEnabled, 
  getBiometricName 
} from '@services/biometric';
import { getReauthenticationMessage } from '@utils/reauthentication';

export default function SecuritySettingsScreen() {
  const { colors } = useTheme();
  const { user } = useAuthStore();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [biometricEnabled, setBiometricEnabledState] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricName, setBiometricName] = useState('Biometric');
  const [isLoadingBiometric, setIsLoadingBiometric] = useState(true);
  const [isTogglingBiometric, setIsTogglingBiometric] = useState(false);
  const [showReauthModal, setShowReauthModal] = useState(false);

  const handleBack = () => {
    router.back();
  };

  // Check biometric availability and current state
  useEffect(() => {
    async function checkBiometric() {
      try {
        const [available, enabled, name] = await Promise.all([
          isBiometricAvailable(),
          isBiometricEnabled(),
          getBiometricName(),
        ]);
        setBiometricAvailable(available);
        setBiometricEnabledState(enabled);
        setBiometricName(name);
      } catch (error) {
        console.error('Error checking biometric:', error);
      } finally {
        setIsLoadingBiometric(false);
      }
    }
    checkBiometric();
  }, []);

  const handleBiometricToggle = async (value: boolean) => {
    setIsTogglingBiometric(true);
    try {
      await setBiometricEnabled(value);
      setBiometricEnabledState(value);
      Alert.alert(
        'Success',
        value 
          ? `${biometricName} authentication has been enabled`
          : `${biometricName} authentication has been disabled`
      );
    } catch (error) {
      console.error('Error toggling biometric:', error);
      Alert.alert('Error', 'Failed to update biometric settings. Please try again.');
    } finally {
      setIsTogglingBiometric(false);
    }
  };

  const validatePassword = () => {
    if (!newPassword || !confirmPassword) {
      Alert.alert('Error', 'Please fill in all fields');
      return false;
    }

    if (newPassword.length < 8) {
      Alert.alert('Error', 'Password must be at least 8 characters long');
      return false;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return false;
    }

    return true;
  };

  const handleUpdatePassword = async () => {
    if (!validatePassword()) return;
    
    // Show 2FA modal for verification
    setShowReauthModal(true);
  };

  const handleReauthSuccess = async () => {
    setShowReauthModal(false);
    setIsUpdating(true);
    try {
      const { error } = await updatePassword(newPassword);
      if (error) {
        Alert.alert('Error', error.message || 'Failed to update password');
      } else {
        Alert.alert(
          'Success',
          'Your password has been updated successfully',
          [
            {
              text: 'OK',
              onPress: () => {
                setNewPassword('');
                setConfirmPassword('');
                router.back();
              },
            },
          ]
        );
      }
    } catch (error) {
      console.error('Password update error:', error);
      Alert.alert('Error', 'Failed to update password. Please try again.');
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={{ flex: 1 }}>
        {/* Header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16 }}>
          <TouchableOpacity onPress={handleBack} style={{ marginRight: 16 }}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text size="lg" weight="bold" style={{ color: colors.text }}>
            Security
          </Text>
        </View>

        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
          <View style={{ paddingHorizontal: 20 }}>
            {/* Biometric Authentication Section */}
            {biometricAvailable && (
              <>
                <Text size="xs" weight="semibold" style={{ color: colors.textSecondary, marginBottom: 12, marginTop: 8 }}>
                  BIOMETRIC AUTHENTICATION
                </Text>
                <View style={[styles.inputContainer, { backgroundColor: colors.backgroundSecondary }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <View style={{ flex: 1 }}>
                      <Text size="sm" weight="semibold" style={{ color: colors.text, marginBottom: 4 }}>
                        {biometricName}
                      </Text>
                      <Text size="xs" style={{ color: colors.textSecondary }}>
                        Use {biometricName} to unlock the app
                      </Text>
                    </View>
                    {isLoadingBiometric ? (
                      <ActivityIndicator size="small" color={colors.accentPrimary} />
                    ) : (
                      <Switch
                        value={biometricEnabled}
                        onValueChange={handleBiometricToggle}
                        disabled={isTogglingBiometric}
                        trackColor={{ false: colors.surfaceAlt, true: colors.accentPrimary }}
                        thumbColor={biometricEnabled ? '#FFFFFF' : colors.textSecondary}
                      />
                    )}
                  </View>
                </View>
              </>
            )}

            {/* Change Password Section */}
            <Text size="xs" weight="semibold" style={{ color: colors.textSecondary, marginBottom: 12, marginTop: 8 }}>
              CHANGE PASSWORD
            </Text>

            <View style={[styles.inputContainer, { backgroundColor: colors.backgroundSecondary }]}>
              <Text size="sm" weight="semibold" style={{ color: colors.text, marginBottom: 8 }}>
                New Password
              </Text>
              <View style={{ position: 'relative' }}>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                      color: colors.text,
                      paddingRight: 48,
                    },
                  ]}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="Enter new password"
                  placeholderTextColor={colors.textTertiary}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!isUpdating}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: 12,
                    top: 12,
                    padding: 4,
                  }}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>
              </View>
              <Text size="xs" style={{ color: colors.textSecondary, marginTop: 4 }}>
                Must be at least 8 characters long
              </Text>
            </View>

            <View style={[styles.inputContainer, { backgroundColor: colors.backgroundSecondary, marginTop: 16 }]}>
              <Text size="sm" weight="semibold" style={{ color: colors.text, marginBottom: 8 }}>
                Confirm New Password
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Re-enter new password"
                placeholderTextColor={colors.textTertiary}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isUpdating}
              />
            </View>

            {/* Update Button */}
            <TouchableOpacity
              style={[
                styles.updateButton,
                {
                  backgroundColor:
                    !newPassword || !confirmPassword || isUpdating
                      ? colors.surfaceAlt
                      : colors.accentPrimary,
                },
              ]}
              onPress={handleUpdatePassword}
              disabled={!newPassword || !confirmPassword || isUpdating}
            >
              {isUpdating ? (
                <ActivityIndicator size="small" color={colors.background} />
              ) : (
                <>
                  <Ionicons name="lock-closed-outline" size={20} color={colors.background} />
                  <Text size="base" weight="semibold" style={{ color: colors.background, marginLeft: 8 }}>
                    Update Password
                  </Text>
                </>
              )}
            </TouchableOpacity>

            {/* Security Info */}
            <View style={[styles.infoBox, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}>
              <Ionicons name="information-circle-outline" size={24} color={colors.accentPrimary} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text size="sm" weight="semibold" style={{ color: colors.text, marginBottom: 4 }}>
                  Password Security Tips
                </Text>
                <Text size="xs" style={{ color: colors.textSecondary, lineHeight: 18 }}>
                  • Use a mix of uppercase, lowercase, numbers, and symbols{'\n'}
                  • Avoid common words or personal information{'\n'}
                  • Don't reuse passwords from other accounts{'\n'}
                  • Consider using a password manager
                </Text>
              </View>
            </View>
          </View>
        </ScrollView>
      </View>

      {/* 2FA Reauthentication Modal */}
      <ReauthenticationModal
        visible={showReauthModal}
        onSuccess={handleReauthSuccess}
        onCancel={() => setShowReauthModal(false)}
        title="Verify your identity"
        description={getReauthenticationMessage(user)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  inputContainer: {
    padding: 16,
    borderRadius: 12,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
  },
  updateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    marginTop: 24,
  },
  infoBox: {
    flexDirection: 'row',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 24,
  },
});

