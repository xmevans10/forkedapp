/**
 * Create Screen - AI Recipe Generation (X-Style Compose)
 */
import { KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { BannerNotification } from '@components/base';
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
});
