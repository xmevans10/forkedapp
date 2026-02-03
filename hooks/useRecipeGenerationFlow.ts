import React, { useState, useRef } from 'react';
import { Keyboard } from 'react-native';
import { useRouter } from 'expo-router';
import { useRecipeStore } from '@stores';
import { useAuthStore } from '@stores/authStore';
import { logTelemetry } from '@utils/telemetry';
import { usePlacement } from 'expo-superwall';
import { SUPERWALL_PLACEMENTS } from '@constants/paywall';
import { useNotification } from '@hooks';

export function useRecipeGenerationFlow() {
  const { generateRecipeWithImage, isGenerating, currentRecipe, error, clearError } = useRecipeStore();
  const { user, isPro } = useAuthStore();
  const router = useRouter();
  const lastGenerateTime = useRef(0);
  const [wasGenerating, setWasGenerating] = useState(false);

  const { bannerVisible, bannerMessage, bannerType, showBanner, dismissBanner } = useNotification();

  const { registerPlacement } = usePlacement({
    onDismiss: (_, result) => {
      const dismissTime = new Date().toISOString();
      console.log(`[PAYWALL_DEBUG] [useRecipeGenerationFlow] Paywall dismissed at ${dismissTime}`);
      console.log(`[PAYWALL_DEBUG] [useRecipeGenerationFlow] Dismiss result:`, {
        result,
        resultType: typeof result,
        resultKeys: result ? Object.keys(result) : [],
        fullResult: result,
      });
      logTelemetry('upgrade_flow_dismissed', { result });
    },
    onPresent: (info) => {
      const presentTime = new Date().toISOString();
      console.log(`[PAYWALL_DEBUG] [useRecipeGenerationFlow] ✅ Paywall presented at ${presentTime}`);
      console.log(`[PAYWALL_DEBUG] [useRecipeGenerationFlow] Presentation info:`, {
        placement: SUPERWALL_PLACEMENTS.UPGRADE_PRO,
        infoType: typeof info,
        infoKeys: info ? Object.keys(info) : [],
        fullInfo: info,
      });
      console.log('[useRecipeGenerationFlow] Paywall presented:', info);
      logTelemetry('paywall_presented', { placement: SUPERWALL_PLACEMENTS.UPGRADE_PRO, ...info });
    },
    onError: (err) => {
      const errorTime = new Date().toISOString();
      console.error(`[PAYWALL_DEBUG] [useRecipeGenerationFlow] ❌ Paywall error at ${errorTime}`);
      console.error(`[PAYWALL_DEBUG] [useRecipeGenerationFlow] Error details:`, {
        errorType: typeof err,
        errorMessage: typeof err === 'string' ? err : (err as any)?.message || 'Unknown error',
        errorStack: err instanceof Error ? err.stack : 'No stack trace',
        errorKeys: err ? Object.keys(err) : [],
        fullError: err,
        placement: SUPERWALL_PLACEMENTS.UPGRADE_PRO,
      });
      console.error('[useRecipeGenerationFlow] Paywall error:', err);
      const errorMessage = typeof err === 'string' ? err : (err as any)?.message || 'Unknown error';
      logTelemetry('paywall_error', { placement: SUPERWALL_PLACEMENTS.UPGRADE_PRO, error: errorMessage });
      // Show fallback error banner when paywall fails to present
      showBanner('Unable to show upgrade options. Please try again or visit Settings to upgrade.', 'error');
    },
  });

  // TODO: Design paywall in Superwall dashboard for 'upgrade_pro' placement
  // Requirements:
  // - Show current usage: "3 of 3 free recipes used this month"
  // - Pro plan offer: "$9.99/month - Unlimited recipes & images"
  // - Upgrade CTA button that triggers purchaseFromAppStore/purchaseFromGooglePlay
  // - Handle pending/purchased/failed states from purchase controller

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

      // Check if error is quota-related and show paywall
      if (error && typeof error === 'object' && 'code' in error) {
        const err = error as any;
        if (err.code === 'quota-exceeded' && user) {
          console.log(`[PAYWALL_DEBUG] [useRecipeGenerationFlow] Quota exceeded - triggering paywall`);
          console.log(`[PAYWALL_DEBUG] [useRecipeGenerationFlow] Error code: ${err.code}, User ID: ${user.id}`);
          console.log('[useRecipeGenerationFlow] Quota exceeded - showing paywall');
          logTelemetry('recipe_quota_exhausted', { user_id: user.id });
          try {
            console.log(`[PAYWALL_DEBUG] [useRecipeGenerationFlow] Calling registerPlacement with placement: ${SUPERWALL_PLACEMENTS.UPGRADE_PRO}`);
            await registerPlacement({ placement: SUPERWALL_PLACEMENTS.UPGRADE_PRO });
            console.log(`[PAYWALL_DEBUG] [useRecipeGenerationFlow] ✅ registerPlacement completed successfully`);
          } catch (paywallError) {
            console.error(`[PAYWALL_DEBUG] [useRecipeGenerationFlow] ❌ Paywall registration failed`);
            console.error(`[PAYWALL_DEBUG] [useRecipeGenerationFlow] Paywall error details:`, {
              errorType: paywallError?.constructor?.name || typeof paywallError,
              errorMessage: paywallError instanceof Error ? paywallError.message : String(paywallError),
              errorStack: paywallError instanceof Error ? paywallError.stack : 'No stack trace',
              errorKeys: paywallError ? Object.keys(paywallError) : [],
              fullError: paywallError,
            });
            console.error('[useRecipeGenerationFlow] Paywall registration failed:', paywallError);
            // Fallback banner will be shown by onError callback, but also show here as backup
            showBanner('Daily recipe limit reached. Upgrade to Pro for more access.', 'error');
          }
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
  };
}
