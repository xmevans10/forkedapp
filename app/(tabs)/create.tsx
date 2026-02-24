/**
 * Create Screen - AI Recipe Generation (X-Style Compose)
 */
import { KeyboardAvoidingView, Platform, StyleSheet, Modal, View, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { BannerNotification, Text } from '@components/base';
import { ComposeForm, CreateHeader } from '@components/create';
import { useTheme } from '@contexts';
import { useRouter } from 'expo-router';
import { useRecipeGenerationFlow } from '@hooks/useRecipeGenerationFlow';

export default function CreateScreen() {
  const { colors } = useTheme();
  const router = useRouter();

  const {
    handleGenerateRecipe,
    isGenerating,
    bannerVisible,
    bannerMessage,
    bannerType,
    dismissBanner,
    isQuotaBlocked,
    isQuotaModalVisible,
    dismissQuotaModal,
  } = useRecipeGenerationFlow();

  const handleCancel = () => {
    router.back();
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <StatusBar style="dark" hidden={false} translucent={false} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        {/* Header */}
        <CreateHeader onCancel={handleCancel} disabled={isGenerating} colors={colors} />

        {/* Compose Form */}
        <ComposeForm
          onGenerate={handleGenerateRecipe}
          isGenerating={isGenerating}
          isQuotaBlocked={isQuotaBlocked}
        />
      </KeyboardAvoidingView>

      {/* Banner Notification */}
      <BannerNotification
        visible={bannerVisible}
        message={bannerMessage}
        type={bannerType}
        onDismiss={dismissBanner}
        duration={bannerType === 'error' ? 5000 : 4000}
      />

      <Modal
        visible={isQuotaModalVisible}
        transparent
        animationType="fade"
        onRequestClose={dismissQuotaModal}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 8 }}>
              sorry!
            </Text>
            <Text size="sm" style={{ color: colors.textSecondary, textAlign: 'center' }}>
              more recipes at midnight
            </Text>
            <TouchableOpacity
              onPress={dismissQuotaModal}
              style={[styles.modalButton, { backgroundColor: colors.accentPrimary }]}
              accessibilityRole="button"
              accessibilityLabel="dismiss quota notice"
            >
              <Text size="sm" weight="semibold" style={{ color: 'white' }}>
                ok
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalContent: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 24,
    alignItems: 'center',
    gap: 12,
  },
  modalButton: {
    marginTop: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
  },
});
