/**
 * Create Screen - AI Recipe Generation (X-Style Compose)
 */
import { useState, useEffect, useRef } from 'react';
import { View, KeyboardAvoidingView, Platform, Keyboard, StyleSheet, SafeAreaView, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { Logo } from '@components/base';
import { Text } from '@components/base';
import { BannerNotification } from '@components/base';
import { GeneratingModal } from '@components/recipe';
import { ComposeForm } from '@components/create';
import { useTheme } from '@contexts';
import { useRecipeStore } from '@stores';
import { useAuthStore } from '@stores/authStore';
import { useRouter } from 'expo-router';
import { checkRecipeQuota } from '@services/userQuota';
import { logTelemetry } from '@utils/telemetry';
import { usePlacement } from 'expo-superwall';
import { useNotification } from '@hooks';

export default function CreateScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { generateRecipeWithImage, isGenerating, currentRecipe, error, clearError, generationProgress, imageSkipped, imageSkipReason, imageRetryTime } = useRecipeStore();

  const { user } = useAuthStore();
  const lastGenerateTime = useRef(0);

  const { bannerVisible, bannerMessage, bannerType, showBanner, dismissBanner } = useNotification();

  const [wasGenerating, setWasGenerating] = useState(false);
  const [latestRecipes, setLatestRecipes] = useState<any[]>([]);

  const { registerPlacement } = usePlacement({
    onDismiss: (_, result) => {
      logTelemetry('upgrade_flow_dismissed', { result });
    },
    onPresent: (info) => {
      console.log('[CreateScreen] Paywall presented:', info);
      logTelemetry('paywall_presented', { placement: 'upgrade_pro', ...info });
    },
    onError: (error) => {
      console.error('[CreateScreen] Paywall error:', error);
      logTelemetry('paywall_error', { placement: 'upgrade_pro', error: error.message });
    },
  });

  // Watch for generation completion
  useEffect(() => {
    if (wasGenerating && !isGenerating && currentRecipe) {
      setWasGenerating(false);
      router.push('/(tabs)/cookbook');
    }
  }, [isGenerating, currentRecipe, wasGenerating, router]);

  // Watch for errors
  useEffect(() => {
    if (error) {
      setWasGenerating(false);
      showBanner(error, 'error');
      clearError();
    }
  }, [error]);

  // Fetch trending recipes with growth delta
  useEffect(() => {
    const fetchTrending = async () => {
      try {
        const { getLatestRecipes } = await import('@services/recipes');
        const recipes = await getLatestRecipes(user?.id, 3);
        setLatestRecipes(recipes);
      } catch (err) {
        console.error('Failed to fetch trending recipes:', err);
      }
    };
    if (user?.id) {
      fetchTrending();
    }
  }, [user?.id]);

  const handleRefreshLatestRecipes = async () => {
    try {
      const { getLatestRecipes } = await import('@services/recipes');
      const recipes = await getLatestRecipes(user?.id, 3);
      setLatestRecipes(recipes);
    } catch (err) {
      console.error('Failed to fetch latest recipes:', err);
    }
  };

  const handleGenerateRecipe = async (prompt: string, imageStyle: string) => {
    console.log('[CreateScreen] handleGenerateRecipe called', { prompt, imageStyle });

    const now = Date.now();
    if (now - lastGenerateTime.current < 1500) {
      console.log('[CreateScreen] Generation debounced - too soon since last call');
      return;
    }
    lastGenerateTime.current = now;

    try {
      console.log('[CreateScreen] Starting recipe generation flow');
      setWasGenerating(true);

      if (!user) {
        console.error('[CreateScreen] User not logged in');
        throw new Error('You must be logged in to generate recipes');
      }

      console.log('[CreateScreen] Checking recipe quota for user:', user.id);
      const quotaCheck = await checkRecipeQuota(user.id);
      console.log('[CreateScreen] Quota check result:', quotaCheck);

      if (!quotaCheck.canGenerate && quotaCheck.reason === 'quota_exceeded') {
        console.log('[CreateScreen] Quota exceeded - showing paywall');
        logTelemetry('recipe_quota_exhausted', { user_id: user.id });
        await registerPlacement({ placement: 'upgrade_pro' });
        setWasGenerating(false);
        return;
      }

      Keyboard.dismiss();
      router.push('/generating');

      console.log('[CreateScreen] Calling generateRecipeWithImage');

      await generateRecipeWithImage({
        prompt: prompt.trim(),
        imageStyle: imageStyle,
        dietaryTags: [],
        servings: 4,
        imageEnabled: true,
      });

      console.log('[CreateScreen] generateRecipeWithImage completed successfully');
    } catch (error) {
      console.error('[CreateScreen] Recipe generation error:', error);
      setWasGenerating(false);
      const errorMessage = error instanceof Error ? error.message : 'oops! couldn\'t create that recipe.';
      console.error('[CreateScreen] Showing error banner:', errorMessage);
      showBanner(errorMessage, 'error');
    }
  };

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
        <View style={[styles.header, { borderBottomColor: colors.divider }]}>
          <TouchableOpacity onPress={handleCancel} disabled={isGenerating} style={styles.cancelButton}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
          <View style={styles.logoContainer}>
            <Logo size="lg" />
          </View>
          <View style={styles.spacer} />
        </View>

        {/* Compose Form */}
        <ComposeForm
          onGenerate={handleGenerateRecipe}
          isGenerating={isGenerating}
          error={error}
          latestRecipes={latestRecipes}
          onRefreshLatestRecipes={handleRefreshLatestRecipes}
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

      {/* Generating Modal */}
      <GeneratingModal
        isVisible={isGenerating}
        progress={generationProgress}
        imageSkipped={imageSkipped}
        imageSkipReason={imageSkipReason}
        imageRetryTime={imageRetryTime}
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  cancelButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spacer: {
    width: 36,
    height: 36,
  },
});
