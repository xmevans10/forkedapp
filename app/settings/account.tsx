import { View, ScrollView, TouchableOpacity, Alert, TextInput, Modal, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, UsageIndicator } from '@components/base';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { deleteAccount } from '@services/auth';
import { useState, useEffect } from 'react';
import { useQuotaState } from '@hooks/useQuotaState';
import { logTelemetry } from '@utils/telemetry';

export default function AccountSettingsScreen() {
  const { colors } = useTheme();
  const { signOut, user, isTrial, subscriptionExpiry } = useAuthStore();
  const { usage } = useQuotaState();
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [trialDaysRemaining, setTrialDaysRemaining] = useState<number | null>(null);

  useEffect(() => {
    if (isTrial && subscriptionExpiry) {
      const now = Date.now();
      const expiry = subscriptionExpiry.getTime();
      const daysRemaining = Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));
      setTrialDaysRemaining(Math.max(0, daysRemaining));
    } else {
      setTrialDaysRemaining(null);
    }
  }, [isTrial, subscriptionExpiry]);

  const handleBack = () => {
    router.back();
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText.toLowerCase() !== 'delete' || !user) {
      Alert.alert('Error', 'Please type "delete" to confirm');
      return;
    }

    setIsDeleting(true);
    try {
      logTelemetry('account_delete_requested', {
        userId: user.id,
      });
      const { error } = await deleteAccount(user.id);
      if (error) {
        Alert.alert('Error', 'Failed to delete account. Please try again or contact support.');
        setIsDeleting(false);
      } else {
        // Success - user is signed out and redirected automatically
        setShowDeleteModal(false);
        Alert.alert('Account Deleted', 'Your account has been permanently deleted.');
        logTelemetry('account_delete_completed', {
          userId: user.id,
        });
      }
    } catch (error) {
      console.error('Delete account error:', error);
      Alert.alert('Error', 'Failed to delete account. Please try again or contact support.');
      setIsDeleting(false);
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
            Account Settings
          </Text>
        </View>

        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
          <View style={{ paddingHorizontal: 20 }}>
            {/* Trial Status Section */}
            {isTrial && trialDaysRemaining !== null && (
              <>
                <Text size="sm" weight="bold" style={{ color: colors.textSecondary, marginBottom: 8, marginTop: 8, textTransform: 'uppercase' }}>
                  subscription
                </Text>
                
                <View
                  style={{ 
                    flexDirection: 'row', 
                    alignItems: 'center', 
                    justifyContent: 'space-between', 
                    paddingVertical: 16, 
                    paddingHorizontal: 16, 
                    backgroundColor: colors.brandPrimaryLight, 
                    borderRadius: 8, 
                    marginBottom: 12 
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text size="sm" weight="bold" style={{ color: colors.brandPrimaryDark, marginBottom: 4 }}>
                      Free Trial Active
                    </Text>
                    <Text size="xs" style={{ color: colors.brandPrimaryDark, opacity: 0.8, marginBottom: 4 }}>
                      {trialDaysRemaining === 0 
                        ? 'Your trial ends today' 
                        : trialDaysRemaining === 1 
                        ? '1 day remaining in your trial' 
                        : `${trialDaysRemaining} days remaining in your trial`}
                    </Text>
                    {subscriptionExpiry && (
                      <Text size="xs" style={{ color: colors.brandPrimaryDark, opacity: 0.7, marginTop: 4 }}>
                        Billing starts: {subscriptionExpiry.toLocaleDateString()}
                      </Text>
                    )}
                  </View>
                </View>
              </>
            )}

            {/* Usage Indicator */}
            {usage && (
              <UsageIndicator
                data={usage}
                compact={false}
                showPeriodEnd={true}
              />
            )}

            <Text size="sm" weight="bold" style={{ color: colors.textSecondary, marginBottom: 8, marginTop: 8, textTransform: 'uppercase' }}>
              profile
            </Text>

            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 12 }}
              onPress={() => router.push('/edit-profile')}
            >
              <Ionicons name="person-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
              <Text size="sm" weight="bold" style={{ color: colors.text }}>
                Edit Profile
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 12 }}
              onPress={() => {
                Alert.alert(
                  'Sign Out',
                  'Are you sure you want to sign out?',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Sign Out', style: 'destructive', onPress: signOut }
                  ]
                );
              }}
            >
              <Ionicons name="log-out-outline" size={20} color={colors.error} style={{ marginRight: 12 }} />
              <Text size="sm" weight="bold" style={{ color: colors.error }}>
                Sign Out
              </Text>
            </TouchableOpacity>


            {/* Danger Zone */}
            <View style={{ marginTop: 32, paddingTop: 24, borderTopWidth: 1, borderTopColor: colors.border }}>
              <Text size="sm" weight="bold" style={{ color: colors.textSecondary, marginBottom: 16 }}>
                DANGER ZONE
              </Text>
              <Text size="xs" style={{ color: colors.textSecondary, marginBottom: 12, lineHeight: 18 }}>
                Account deletion is permanent and cannot be undone. Our support team can help if you need a data export first—reach out via the Support screen or email <Text weight="semibold">support@forked.app</Text>.
              </Text>
              
              <TouchableOpacity
                style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: 'rgba(244, 67, 54, 0.1)', borderRadius: 8, borderWidth: 1, borderColor: colors.error }}
                onPress={() => setShowDeleteModal(true)}
              >
                <Ionicons name="trash-outline" size={20} color={colors.error} style={{ marginRight: 12 }} />
                <View style={{ flex: 1 }}>
                  <Text size="sm" weight="bold" style={{ color: colors.error }}>
                    Delete Account
                  </Text>
                  <Text size="xs" style={{ color: colors.error, marginTop: 2 }}>
                    Permanently delete your account and all data
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </View>

      {/* Delete Confirmation Modal */}
      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={() => !isDeleting && setShowDeleteModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHeader}>
              <Ionicons name="warning" size={48} color={colors.error} />
              <Text size="xl" weight="bold" style={{ color: colors.text, marginTop: 16 }}>
                Delete Account?
              </Text>
            </View>

            <View style={styles.modalBody}>
              <Text size="sm" style={{ color: colors.text, marginBottom: 16, textAlign: 'center' }}>
                This action cannot be undone. All your recipes, saved items, followers, and account data will be permanently deleted.
              </Text>

              <Text size="sm" weight="semibold" style={{ color: colors.text, marginBottom: 8 }}>
                Type "delete" to confirm:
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
                value={deleteConfirmText}
                onChangeText={setDeleteConfirmText}
                placeholder="delete"
                placeholderTextColor={colors.textTertiary}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isDeleting}
              />
            </View>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[
                  styles.button,
                  styles.cancelButton,
                  { borderColor: colors.border },
                ]}
                onPress={() => {
                  setShowDeleteModal(false);
                  setDeleteConfirmText('');
                }}
                disabled={isDeleting}
              >
                <Text size="sm" weight="semibold" style={{ color: colors.text }}>
                  Cancel
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.button,
                  styles.deleteButton,
                  { backgroundColor: deleteConfirmText.toLowerCase() === 'delete' && !isDeleting ? colors.error : colors.surfaceAlt },
                ]}
                onPress={handleDeleteAccount}
                disabled={deleteConfirmText.toLowerCase() !== 'delete' || isDeleting}
              >
                {isDeleting ? (
                  <ActivityIndicator size="small" color={colors.background} />
                ) : (
                  <Text size="sm" weight="semibold" style={{ color: colors.background }}>
                    Delete Forever
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 16,
    padding: 24,
  },
  modalHeader: {
    alignItems: 'center',
    marginBottom: 24,
  },
  modalBody: {
    marginBottom: 24,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    borderWidth: 1,
  },
  deleteButton: {
    // backgroundColor set dynamically
  },
});
