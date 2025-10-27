/**
 * Create Screen - AI & Manual Recipe Creation
 * Bundler refresh: 2025-10-19
 */
import { useState, useEffect, useRef } from 'react';
import { View, TouchableOpacity, KeyboardAvoidingView, Platform, Keyboard, StyleSheet } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Text, BannerNotification } from '@components/base';
import { GeneratingModal } from '@components/recipe';
import { AIRecipeForm, ManualRecipeForm } from '@components/create';
import { useTheme } from '@contexts';
import { useRecipeStore } from '@stores';
import { useAuthStore } from '@stores/authStore';
import { useRouter } from 'expo-router';
import { getTrendingRecipes } from '@services/recipes';
import AsyncStorage from '@react-native-async-storage/async-storage';

const CREATION_MODE_KEY = '@forked_creation_mode';

type CreationMode = 'ai' | 'manual';

export default function CreateScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { generateRecipeWithImage, createManualRecipe, isGenerating, currentRecipe, error, clearError, generationProgress, imageSkipped, imageSkipReason, imageRetryTime } = useRecipeStore();

  const { user } = useAuthStore();
  const lastGenerateTime = useRef(0);

  // Personality microcopy for loading states
  const loadingMessages = [
    'Cooking up something special...',
    'Whisking your recipe together...',
    'Simmering your creation...',
    'Adding a pinch of magic...',
    'Crafting your culinary vision...',
  ];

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
      
      await generateRecipeWithImage({
        prompt: prompt,
        style: 'comfort', // Default style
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

  const handleSaveManualDraft = async (recipeData: any) => {
    if (!user) {
      showBanner('hey there! please sign in to save recipes', 'error');
      return;
    }

    setIsSavingManual(true);
    try {
      await createManualRecipe(recipeData);
      showBanner('recipe saved to drafts! 🎉', 'success');
      
      // Navigate to cookbook after short delay
      setTimeout(() => {
        router.push('/(tabs)/cookbook');
      }, 1500);
    } catch (error) {
      console.error('Failed to save manual recipe:', error);
      showBanner(
        error instanceof Error ? error.message : 'couldn\'t save that recipe',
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
        <View style={[styles.content, { paddingTop: 16, paddingBottom: insets.bottom + 16 }]}>
          {/* Header */}
          <View style={styles.header}>
            <Text size="xxl" weight="bold" style={{ color: colors.text }}>
              create recipe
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
                  ai magic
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
                  build it yourself
                </Text>
              </TouchableOpacity>
          </View>
        </View>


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
  header: { 
    marginBottom: 24 
  },
  modeToggle: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    marginTop: 12,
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
