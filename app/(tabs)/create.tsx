/**
 * Create Screen - AI Recipe Generation
 */
import { useState, useEffect, useRef } from 'react';
import { View, KeyboardAvoidingView, Platform, Keyboard, StyleSheet } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { BannerNotification } from '@components/base';
import { GeneratingModal } from '@components/recipe';
import { AIRecipeForm } from '@components/create';
import { useTheme } from '@contexts';
import { useRecipeStore } from '@stores';
import { useAuthStore } from '@stores/authStore';
import { useRouter } from 'expo-router';
import { getTrendingRecipes } from '@services/recipes';
import { useNotification } from '@hooks';
import { usePlacement } from 'expo-superwall';
import { checkRecipeQuota } from '@services/userQuota';
import { logTelemetry } from '@utils/telemetry';

export default function CreateScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { generateRecipeWithImage, isGenerating, currentRecipe, error, clearError, generationProgress, imageSkipped, imageSkipReason, imageRetryTime } = useRecipeStore();

  const { user } = useAuthStore();
  const lastGenerateTime = useRef(0);

  // Use reusable notification hook
  const { bannerVisible, bannerMessage, bannerType, showBanner, dismissBanner } = useNotification();

  const [wasGenerating, setWasGenerating] = useState(false);
  const [trendingRecipes, setTrendingRecipes] = useState<any[]>([]);

  // Superwall placement for upgrade
  const { registerPlacement } = usePlacement({
    onDismiss: (_, result) => {
      logTelemetry('upgrade_flow_dismissed', { result });
    },
  });

  // Watch for generation completion
  useEffect(() => {
    if (wasGenerating && !isGenerating && currentRecipe) {
      // Generation completed successfully!
      setWasGenerating(false);
      
      // Navigate to cookbook when generation completes
      router.push('/(tabs)/cookbook');
    }
  }, [isGenerating, currentRecipe, wasGenerating, router]);

  // Watch for errors and quota exceeded
  useEffect(() => {
    if (error) {
      setWasGenerating(false);
      
      showBanner(error, 'error');
      clearError();
    }
  }, [error]);

  // Fetch trending recipes
  useEffect(() => {
    const fetchTrending = async () => {
      const recipes = await getTrendingRecipes(user?.id, 6);
      setTrendingRecipes(recipes);
    };
    fetchTrending();
  }, [user]);


  const handleGenerateRecipe = async (prompt: string, imageStyle: string) => {
    // Debounce: prevent double-tap
    const now = Date.now();
    if (now - lastGenerateTime.current < 1500) {
      return;
    }
    lastGenerateTime.current = now;

    try {
      setWasGenerating(true);

      // Check quota before generating
      if (!user) {
        throw new Error('You must be logged in to generate recipes');
      }

      const quotaCheck = await checkRecipeQuota(user.id);
      
      if (!quotaCheck.canGenerate && quotaCheck.reason === 'quota_exceeded') {
        // Show upgrade paywall for quota exceeded
        logTelemetry('recipe_quota_exhausted', { user_id: user.id });
        await registerPlacement({ placement: 'upgrade_pro' });
        setWasGenerating(false);
        return;
      }

      // Dismiss keyboard
      Keyboard.dismiss();

      await generateRecipeWithImage({
        prompt: prompt,
        imageStyle: imageStyle,
        dietaryTags: [],
        servings: 4,
      });
    } catch (error) {
      setWasGenerating(false);
      showBanner(
        error instanceof Error ? error.message : 'oops! couldn\'t create that recipe.',
        'error'
      );
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top','bottom']}>
      <StatusBar style="dark" hidden={false} translucent={false} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <View style={[styles.content, { paddingTop: 16, paddingBottom: insets.bottom + 16 }]}>
          {/* AI Recipe Form */}
          <AIRecipeForm
            onGenerate={handleGenerateRecipe}
            isGenerating={isGenerating}
            error={error}
            trendingRecipes={trendingRecipes}
          />
        </View>
      </KeyboardAvoidingView>

      {/* Banner Notification - Using hook */}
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
    backgroundColor: '#F9F5EC' // Same as home page background color
  },
  flex: { 
    flex: 1 
  },
  content: { 
    flex: 1,
    paddingHorizontal: 24 
  },
});
