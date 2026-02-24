import React, { useState, useRef } from 'react';
import { Keyboard } from 'react-native';
import { useRouter } from 'expo-router';
import { useRecipeStore } from '@stores';
import { useAuthStore } from '@stores/authStore';
import { logTelemetry } from '@utils/telemetry';
import { useNotification } from '@hooks';

export function useRecipeGenerationFlow() {
  const { generateRecipeWithImage, isGenerating, currentRecipe, error, clearError } = useRecipeStore();
  const { user } = useAuthStore();
  const router = useRouter();
  const lastGenerateTime = useRef(0);
  const [wasGenerating, setWasGenerating] = useState(false);
  const [isQuotaBlocked, setIsQuotaBlocked] = useState(false);
  const [quotaBlockedDayKey, setQuotaBlockedDayKey] = useState<string | null>(null);
  const [isQuotaModalVisible, setIsQuotaModalVisible] = useState(false);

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

  const handleGenerateRecipe = async (prompt: string, imageStyle: string) => {
    console.log('[useRecipeGenerationFlow] handleGenerateRecipe called', { prompt, imageStyle });

    if (isQuotaBlocked) {
      const currentDayKey = getLocalDayKey(new Date());
      if (quotaBlockedDayKey && currentDayKey !== quotaBlockedDayKey) {
        setIsQuotaBlocked(false);
        setQuotaBlockedDayKey(null);
      } else {
        setIsQuotaModalVisible(true);
        return;
      }
    }

    const now = Date.now();
    if (now - lastGenerateTime.current < 1500) {
      console.log('[useRecipeGenerationFlow] Generation debounced - too soon since last call');
      return;
    }
    lastGenerateTime.current = now;

    try {
      console.log('[useRecipeGenerationFlow] Starting recipe generation flow');
      setWasGenerating(true);

      if (!user) {
        console.error('[useRecipeGenerationFlow] User not logged in');
        throw new Error('You must be logged in to generate recipes');
      }

      // Note: Quota check now happens server-side in the edge function
      // No need for client-side pre-check - server will return quota_exceeded error if needed

      Keyboard.dismiss();
      router.push('/generating');

      console.log('[useRecipeGenerationFlow] Calling generateRecipeWithImage');

      await generateRecipeWithImage({
        prompt: prompt.trim(),
        imageStyle: imageStyle,
        dietaryTags: [],
        servings: 4,
        imageEnabled: true,
      });

      console.log('[useRecipeGenerationFlow] generateRecipeWithImage completed successfully');
    } catch (error) {
      console.error('[useRecipeGenerationFlow] Recipe generation error:', error);
      setWasGenerating(false);

      // Navigate back to create screen so banner is visible
      router.back();

      // Check if error is quota-related and show a simple message (paywalls disabled)
      if (error && typeof error === 'object') {
        const err = error as any;
        const errorMessage = error instanceof Error ? error.message.toLowerCase() : '';
        const isQuotaError =
          err.code === 'quota-exceeded' ||
          err.status === 402 ||
          err.status === 429 ||
          errorMessage.includes('quota') ||
          errorMessage.includes('more recipes at midnight');

        if (isQuotaError && user) {
          console.log('[useRecipeGenerationFlow] Quota exceeded');
          logTelemetry('recipe_quota_exhausted', { user_id: user.id });
          setIsQuotaBlocked(true);
          setQuotaBlockedDayKey(getLocalDayKey(new Date()));
          setIsQuotaModalVisible(true);
          return;
        }
      }

      const errorMessage = error instanceof Error ? error.message : 'oops! couldn\'t create that recipe.';
      console.error('[useRecipeGenerationFlow] Showing error banner:', errorMessage);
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
    isQuotaBlocked,
    isQuotaModalVisible,
    dismissQuotaModal: () => setIsQuotaModalVisible(false),
  };
}

function getLocalDayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}
