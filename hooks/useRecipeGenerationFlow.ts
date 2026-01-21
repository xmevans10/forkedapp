import React, { useState, useRef } from 'react';
import { Keyboard } from 'react-native';
import { useRouter } from 'expo-router';
import { useRecipeStore } from '@stores';
import { useAuthStore } from '@stores/authStore';
import { logTelemetry } from '@utils/telemetry';
import { useNotification } from '@hooks';
import { log } from '@lib/logger';

export function useRecipeGenerationFlow() {
  const { generateRecipeWithImage, isGenerating, currentRecipe, error, clearError, selectQuotaExceeded } = useRecipeStore();
  const quotaExceeded = selectQuotaExceeded();
  const { user, isPro } = useAuthStore();
  const router = useRouter();
  const lastGenerateTime = useRef(0);
  const [wasGenerating, setWasGenerating] = useState(false);

  const { bannerVisible, bannerMessage, bannerType, showBanner, dismissBanner } = useNotification();

  // Watch for generation completion
  React.useEffect(() => {
    if (wasGenerating && !isGenerating && currentRecipe) {
      setWasGenerating(false);
      router.push('/(tabs)/cookbook');
    }
  }, [isGenerating, currentRecipe, wasGenerating, router]);

  // Watch for errors
  React.useEffect(() => {
    if (error) {
      setWasGenerating(false);
      showBanner(error, 'error');
      clearError();
    }
  }, [error]);

  // Watch for quota exceeded - navigate to paywall
  React.useEffect(() => {
    if (quotaExceeded && user) {
      log.debug('[useRecipeGenerationFlow] Quota exceeded detected - navigating to paywall');
      logTelemetry('recipe_quota_exhausted', { user_id: user.id });
      setWasGenerating(false);
      router.push('/paywall');
    }
  }, [quotaExceeded, user, router]);

  const handleGenerateRecipe = async (prompt: string, imageStyle: string) => {
    log.debug('[useRecipeGenerationFlow] handleGenerateRecipe called', { prompt, imageStyle });

    const now = Date.now();
    if (now - lastGenerateTime.current < 1500) {
      log.debug('[useRecipeGenerationFlow] Generation debounced - too soon since last call');
      return;
    }
    lastGenerateTime.current = now;

    try {
      log.debug('[useRecipeGenerationFlow] Starting recipe generation flow');
      setWasGenerating(true);

      if (!user) {
        log.error('[useRecipeGenerationFlow] User not logged in');
        throw new Error('You must be logged in to generate recipes');
      }

      // Note: Quota check now happens server-side in the edge function
      // No need for client-side pre-check - server will return quota_exceeded error if needed

      Keyboard.dismiss();
      router.push('/generating');

      log.debug('[useRecipeGenerationFlow] Calling generateRecipeWithImage');

      await generateRecipeWithImage({
        prompt: prompt.trim(),
        imageStyle: imageStyle,
        dietaryTags: [],
        servings: 4,
        imageEnabled: true,
      });

      log.debug('[useRecipeGenerationFlow] generateRecipeWithImage completed successfully');
    } catch (error) {
      log.error('[useRecipeGenerationFlow] Recipe generation error', { error: error instanceof Error ? error.message : String(error) });
      setWasGenerating(false);

      // Navigate back to create screen so banner is visible
      router.back();

      // Check if error is quota-related and show paywall
      if (error && typeof error === 'object' && 'code' in error) {
        const err = error as any;
        if (err.code === 'quota-exceeded' && user) {
          log.debug('[useRecipeGenerationFlow] Quota exceeded - navigating to paywall');
          logTelemetry('recipe_quota_exhausted', { user_id: user.id });
          
          // Navigate to paywall screen
          router.push('/paywall');
          return;
        }
      }

      const errorMessage = error instanceof Error ? error.message : 'oops! couldn\'t create that recipe.';
      log.error('[useRecipeGenerationFlow] Showing error banner', { errorMessage });
      showBanner(errorMessage, 'error');
    }
  };

  return {
    handleGenerateRecipe,
    wasGenerating,
    isGenerating,
    bannerVisible,
    bannerMessage,
    bannerType,
    dismissBanner,
  };
}
