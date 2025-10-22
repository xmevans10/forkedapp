/**
 * Create Screen - AI & Manual Recipe Creation
 * Bundler refresh: 2025-10-19
 */
import { useState, useEffect, useRef } from 'react';
import { View, TouchableOpacity, KeyboardAvoidingView, Platform, Keyboard, StyleSheet } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Text, BannerNotification } from '@components/base';
import { AIRecipeForm, ManualRecipeForm } from '@components/create';
import { PaywallModal, QuotaProgressCard } from '@components/billing';
import { useTheme } from '@contexts';
import { useRecipeStore } from '@stores';
import { useAuthStore } from '@stores/authStore';
import { useBillingStore } from '@stores/billingStore';
import { useRouter } from 'expo-router';
import { getTrendingRecipes } from '@services/recipes';
import AsyncStorage from '@react-native-async-storage/async-storage';

const CREATION_MODE_KEY = '@forked_creation_mode';

type CreationMode = 'ai' | 'manual';

export default function CreateScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { generateRecipeWithImage, createManualRecipe, isGenerating, currentRecipe, error, clearError } = useRecipeStore();
  const { user } = useAuthStore();
  const { paywallVisible, showPaywall, hidePaywall } = useBillingStore();
  const lastGenerateTime = useRef(0);

  // Creation mode state
  const [creationMode, setCreationMode] = useState<CreationMode>('ai');
  const [wasGenerating, setWasGenerating] = useState(false);
  const [trendingRecipes, setTrendingRecipes] = useState<any[]>([]);
  const [isSavingManual, setIsSavingManual] = useState(false);
  
  // Banner notification state
  const [bannerVisible, setBannerVisible] = useState(false);
  const [bannerMessage, setBannerMessage] = useState('');
  const [bannerType, setBannerType] = useState<'success' | 'info' | 'error'>('info');

  const showBanner = (message: string, type: 'success' | 'info' | 'error' = 'info') => {
    setBannerMessage(message);
    setBannerType(type);
    setBannerVisible(true);
  };

  // Load saved creation mode preference
  useEffect(() => {
    const loadPreference = async () => {
      try {
        const saved = await AsyncStorage.getItem(CREATION_MODE_KEY);
        if (saved === 'ai' || saved === 'manual') {
          setCreationMode(saved);
        }
      } catch (error) {
        console.error('Failed to load creation mode preference:', error);
      }
    };
    loadPreference();
  }, []);

  // Save creation mode preference
  const handleModeChange = async (mode: CreationMode) => {
    setCreationMode(mode);
    try {
      await AsyncStorage.setItem(CREATION_MODE_KEY, mode);
      
      // Log telemetry
      const { logTelemetry } = await import('@utils/telemetry');
      if (mode === 'manual') {
        logTelemetry('manual_recipe_started', {});
      }
    } catch (error) {
      console.error('Failed to save creation mode preference:', error);
    }
  };

  // Watch for generation completion
  useEffect(() => {
    if (wasGenerating && !isGenerating && currentRecipe) {
      // Generation completed successfully!
      setWasGenerating(false);
      
      // Show success banner
      showBanner('Recipe generated! 🎉 Check your Cookbook drafts', 'success');
      
      // Navigate to cookbook to see the draft
      setTimeout(() => {
        router.push('/(tabs)/cookbook');
      }, 1500);
    }
  }, [isGenerating, currentRecipe, wasGenerating]);

  // Watch for errors and quota exceeded
  useEffect(() => {
    if (error) {
      setWasGenerating(false);
      
      // Check if it's a quota error
      if (error.includes('quota') || error.includes('limit')) {
        showPaywall();
      } else {
        showBanner(error, 'error');
      }
      clearError();
    }
  }, [error]);

  // Fetch trending recipes (for AI mode)
  useEffect(() => {
    if (creationMode === 'ai') {
      const fetchTrending = async () => {
        const recipes = await getTrendingRecipes(user?.id, 6);
        setTrendingRecipes(recipes);
      };
      fetchTrending();
    }
  }, [user, creationMode]);

  // Handle upgrade from paywall
  const handleUpgrade = (tier: 'plus' | 'pro') => {
    console.log(`[CreateScreen] Upgrade to ${tier} requested`);
    // Paywall modal handles the actual Stripe checkout flow
    // This callback is just for logging/analytics
  };

  const handleGenerateRecipe = async (prompt: string) => {
    // Debounce: prevent double-tap
    const now = Date.now();
    if (now - lastGenerateTime.current < 1500) {
      return;
    }
    lastGenerateTime.current = now;

    try {
      setWasGenerating(true);
      
      // Dismiss keyboard
      Keyboard.dismiss();
      
      // Show "generating" banner
      showBanner('Recipe submitted! Creating...', 'info');
      
      await generateRecipeWithImage({
        prompt: prompt,
        style: 'comfort', // Default style
        dietaryTags: [],
        servings: 4,
      });
    } catch (error) {
      setWasGenerating(false);
      showBanner(
        error instanceof Error ? error.message : 'An error occurred while generating the recipe.',
        'error'
      );
    }
  };

  const handleSaveManualDraft = async (recipeData: any) => {
    if (!user) {
      showBanner('Please sign in to save recipes', 'error');
      return;
    }

    setIsSavingManual(true);
    try {
      await createManualRecipe(recipeData);
      showBanner('Recipe saved to drafts! 🎉', 'success');
      
      // Navigate to cookbook after short delay
      setTimeout(() => {
        router.push('/(tabs)/cookbook');
      }, 1500);
    } catch (error) {
      console.error('Failed to save manual recipe:', error);
      showBanner(
        error instanceof Error ? error.message : 'Failed to save recipe',
        'error'
      );
    } finally {
      setIsSavingManual(false);
    }
  };

  const handlePreviewManual = (recipeData: any) => {
    // Navigate to preview screen with recipe data
    router.push({
      pathname: '/recipe-preview',
      params: {
        recipe: JSON.stringify({
          title: recipeData.title,
          description: recipeData.description,
          ingredients: recipeData.ingredients,
          steps: recipeData.steps,
          style: recipeData.style,
          dietaryTags: recipeData.dietaryTags,
          difficulty: recipeData.difficulty,
          prepTime: recipeData.prepTime,
          cookTime: recipeData.cookTime,
          servings: recipeData.servings,
          mealType: recipeData.mealType,
          spiceLevel: recipeData.spiceLevel,
          courseType: recipeData.courseType,
          customTags: recipeData.customTags,
          prompt: recipeData.title, // Use title as prompt for manual recipes
        }),
      },
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top','bottom']}>
      <StatusBar style="dark" hidden={false} translucent={false} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <View style={[styles.content, { paddingTop: 20, paddingBottom: insets.bottom + 16 }]}>
          {/* Header */}
          <View style={styles.header}>
            <Text size="xxl" weight="bold" style={{ color: colors.text }}>
              Create Recipe
            </Text>
            
            {/* Mode Toggle */}
            <View style={[styles.modeToggle, { backgroundColor: colors.backgroundSecondary }]}>
              <TouchableOpacity
                style={[
                  styles.modeButton,
                  creationMode === 'ai' && { backgroundColor: colors.accentPrimary }
                ]}
                onPress={() => handleModeChange('ai')}
              >
                <Text
                  size="sm"
                  weight="semibold"
                  style={{ 
                    color: creationMode === 'ai' ? colors.background : colors.text 
                  }}
                >
                  AI Generate
                </Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[
                  styles.modeButton,
                  creationMode === 'manual' && { backgroundColor: colors.accentPrimary }
                ]}
                onPress={() => handleModeChange('manual')}
              >
                <Text
                  size="sm"
                  weight="semibold"
                  style={{ 
                    color: creationMode === 'manual' ? colors.background : colors.text 
                  }}
                >
                  Manual Builder
                </Text>
              </TouchableOpacity>
          </View>
        </View>

        {/* Quota Progress Card */}
        {user && creationMode === 'ai' && (
          <QuotaProgressCard
            userId={user.id}
            onUpgrade={() => showPaywall()}
          />
        )}

        {/* Conditional Form Rendering */}
        {creationMode === 'ai' ? (
          <AIRecipeForm
            onGenerate={handleGenerateRecipe}
            isGenerating={isGenerating}
            error={error}
            trendingRecipes={trendingRecipes}
          />
        ) : (
          <ManualRecipeForm
            onSaveDraft={handleSaveManualDraft}
            onPreview={handlePreviewManual}
            isSaving={isSavingManual}
          />
        )}
      </View>
      </KeyboardAvoidingView>

      {/* Banner Notification */}
      <BannerNotification
        visible={bannerVisible}
        message={bannerMessage}
        type={bannerType}
        onDismiss={() => setBannerVisible(false)}
        duration={bannerType === 'error' ? 5000 : 4000}
      />

      {/* Paywall Modal */}
      {paywallVisible && (
        <PaywallModal
          visible={paywallVisible}
          onClose={() => hidePaywall()}
          onUpgrade={handleUpgrade}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#F9F9F7' 
  },
  flex: { 
    flex: 1 
  },
  content: { 
    flex: 1,
    paddingHorizontal: 24 
  },
  header: { 
    marginBottom: 24 
  },
  modeToggle: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    marginTop: 16,
  },
  modeButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
