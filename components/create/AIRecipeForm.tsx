import { useState, useRef, useEffect } from 'react';
import { View, StyleSheet, TouchableOpacity, ActivityIndicator, KeyboardAvoidingView, Platform, Keyboard, useWindowDimensions, ScrollView } from 'react-native';
import { Text, TextArea } from '@components/base';
import { TrendingRecipes } from './TrendingRecipes';
import { ImageStyleSelector } from './ImageStyleSelector';
import { AdvancedOptions } from './AdvancedOptions';
import { StickyCTA } from './StickyCTA';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores';
import { RANDOM_PROMPTS } from '@constants';
import * as Haptics from 'expo-haptics';

const MAX_PROMPT_LENGTH = 500;
const SUGGESTED_PROMPTS = [
  'high-protein 15-minute pasta',
  'vegan meal prep bowls',
  'Mediterranean chicken traybake',
];

interface AIRecipeFormProps {
  onGenerate: (options: {
    prompt: string;
    imageStyle: string;
    servings: number;
    dietaryTags: string[];
    timeTarget?: number;
    imageEnabled: boolean;
  }) => Promise<void>;
  isGenerating: boolean;
  error: string | null;
  trendingRecipes: any[];
}

export function AIRecipeForm({ onGenerate, isGenerating, error, trendingRecipes }: AIRecipeFormProps) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const isSmallScreen = width < 768;

  const [prompt, setPrompt] = useState('');
  const [validationError, setValidationError] = useState('');
  const [selectedImageStyle, setSelectedImageStyle] = useState('professional');
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [servings, setServings] = useState(4);
  const [dietaryTags, setDietaryTags] = useState<string[]>([]);
  const [timeTarget, setTimeTarget] = useState<number | undefined>();
  const [imageEnabled, setImageEnabled] = useState(true);
  const [advancedExpanded, setAdvancedExpanded] = useState(false);

  const textAreaRef = useRef(null);
  const characterCount = prompt.length;
  const isPromptValid = prompt.trim().length >= 3;
  const canGenerate = isPromptValid && !isGenerating;
  const showCounter = characterCount >= 40;

  // Keyboard listeners
  useEffect(() => {
    const keyboardDidShow = Keyboard.addListener('keyboardDidShow', () => {
      setIsKeyboardVisible(true);
    });
    const keyboardDidHide = Keyboard.addListener('keyboardDidHide', () => {
      setIsKeyboardVisible(false);
    });

    return () => {
      keyboardDidShow.remove();
      keyboardDidHide.remove();
    };
  }, []);

  const handleGenerateRecipe = async () => {
    setValidationError('');

    if (prompt.trim().length < 3) {
      setValidationError('tell us what you want to make (at least 3 characters) 🥕');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }

    if (!canGenerate) return;

    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      await onGenerate({
        prompt: prompt.trim(),
        imageStyle: selectedImageStyle,
        servings,
        dietaryTags,
        timeTarget,
        imageEnabled,
      });
      setPrompt('');
    } catch (err: any) {
      console.error('Generation error:', err);
      setValidationError('Failed to create recipe. Please try again.');
    }
  };

  const handleSurpriseMe = async () => {
    const randomIndex = Math.floor(Math.random() * RANDOM_PROMPTS.length);
    const randomPrompt = RANDOM_PROMPTS[randomIndex];
    setPrompt(randomPrompt);
    setValidationError('');
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleSuggestedPrompt = (suggestedText: string) => {
    setPrompt(suggestedText);
    setValidationError('');
  };

  const showSuggestions = prompt.length === 0;

  return (
    <View style={styles.container}>
      <ScrollView
        scrollEnabled={!isKeyboardVisible}
        showsVerticalScrollIndicator={false}
        bounces={false}
        alwaysBounceVertical={false}
        overScrollMode="never"
        contentInsetAdjustmentBehavior="never"
        contentInset={{ top: 0, bottom: 0, left: 0, right: 0 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        style={styles.scrollView}
        contentContainerStyle={styles.contentContainer}
      >
        {/* Recipe Idea Label */}
        <Text size="xs" weight="semibold" style={[styles.label, { color: '#666' }]}>
          recipe idea
        </Text>

        {/* Prompt Input with Counter */}
        <View style={styles.promptContainer}>
          <TextArea
            ref={textAreaRef}
            placeholder="e.g., high-protein mediterranean bowls with lemon"
            value={prompt}
            onChangeText={(text) => {
              setPrompt(text);
              setValidationError('');
            }}
            maxLength={MAX_PROMPT_LENGTH}
            showCounter={false}
            error={validationError || error || undefined}
            returnKeyType="done"
            onSubmitEditing={handleGenerateRecipe}
            accessibilityLabel="recipe description input"
            accessibilityHint="enter a description of the dish you want to create"
            style={{ minHeight: 120 }}
          />
          {/* Counter in Top-Right */}
          {showCounter && (
            <Text
              size="xs"
              style={[styles.counter, { color: '#999' }]}
            >
              {characterCount}/{MAX_PROMPT_LENGTH}
            </Text>
          )}
        </View>

        {/* Helper Text */}
        <Text size="xs" style={[styles.helperText, { color: '#999' }]}>
          Describe ingredients, diet, vibe…
        </Text>

        {/* Suggested Prompts */}
        {showSuggestions && (
          <View style={styles.suggestionsRow}>
            {SUGGESTED_PROMPTS.map((suggested) => (
              <TouchableOpacity
                key={suggested}
                onPress={() => handleSuggestedPrompt(suggested)}
                style={[styles.suggestionPill, { borderColor: colors.border, backgroundColor: '#FFF' }]}
              >
                <Text size="xs" style={{ color: colors.text }}>
                  {suggested}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Keyboard CTA Bar (Sticky while typing) */}
        {isKeyboardVisible && (
          <View style={styles.keyboardCTABar}>
            <TouchableOpacity
              onPress={handleGenerateRecipe}
              disabled={!canGenerate}
              style={[styles.keyboardCTA, { backgroundColor: colors.accentPrimary, opacity: canGenerate ? 1 : 0.5 }]}
            >
              {isGenerating ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="small" color="white" />
                  <Text size="xs" style={{ color: 'white', marginLeft: 6, fontWeight: '600' }}>
                    generating…
                  </Text>
                </View>
              ) : (
                <Text size="xs" style={{ color: 'white', fontWeight: '600' }}>
                  Generate recipe
                </Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleSurpriseMe}
              disabled={isGenerating}
              style={[styles.keyboardCTA, { borderColor: colors.border, backgroundColor: '#FFF', borderWidth: 1, opacity: isGenerating ? 0.3 : 1 }]}
            >
              <Text size="xs" style={{ color: colors.text, fontWeight: '600' }}>
                Surprise me
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Primary & Secondary Actions (Side-by-side or stacked) */}
        {!isKeyboardVisible && (
          <View
            style={[
              styles.actionRow,
              isSmallScreen && styles.actionRowStacked,
            ]}
          >
            <TouchableOpacity
              onPress={canGenerate ? handleGenerateRecipe : undefined}
              disabled={!canGenerate}
              style={[
                styles.primaryButton,
                {
                  backgroundColor: colors.accentPrimary,
                  opacity: canGenerate ? 1 : 0.5,
                  flex: isSmallScreen ? 1 : 0,
                },
              ]}
            >
              {isGenerating ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="small" color="white" />
                  <Text size="xs" style={{ color: 'white', marginLeft: 6, fontWeight: '600' }}>
                    generating…
                  </Text>
                </View>
              ) : (
                <Text size="xs" style={{ color: 'white', fontWeight: '600' }}>
                  Generate recipe
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleSurpriseMe}
              disabled={isGenerating}
              style={[
                styles.secondaryButton,
                {
                  borderColor: colors.border,
                  opacity: isGenerating ? 0.3 : 1,
                  flex: isSmallScreen ? 1 : 0,
                },
              ]}
            >
              <Text size="xs" style={{ color: colors.text, fontWeight: '600' }}>
                Surprise me
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Image Style Selector */}
        <View style={styles.section}>
          <ImageStyleSelector
            selectedStyle={selectedImageStyle}
            onStyleChange={setSelectedImageStyle}
          />
        </View>

        {/* Advanced Options */}
        <AdvancedOptions
          expanded={advancedExpanded}
          onToggleExpanded={() => setAdvancedExpanded(!advancedExpanded)}
          servings={servings}
          onServingsChange={setServings}
          dietaryTags={dietaryTags}
          onDietaryTagsChange={setDietaryTags}
          timeTarget={timeTarget}
          onTimeTargetChange={setTimeTarget}
          imageEnabled={imageEnabled}
          onImageEnabledChange={setImageEnabled}
        />

        {/* Trending Recipes - Hidden while keyboard is visible */}
        {!isKeyboardVisible && trendingRecipes.length > 0 && (
          <View style={[styles.section, { marginBottom: 0 }]}>
            <TrendingRecipes recipes={trendingRecipes} />
          </View>
        )}
      </ScrollView>

      {/* Sticky CTA when idle (keyboard closed, prompt exists) */}
      {!isKeyboardVisible && prompt.length > 0 && (
        <StickyCTA
          onGenerate={handleGenerateRecipe}
          onSurpriseMe={handleSurpriseMe}
          isGenerating={isGenerating}
          canGenerate={canGenerate}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    paddingBottom: 0,
  },
  label: {
    marginBottom: 8,
  },
  promptContainer: {
    position: 'relative',
    marginBottom: 2,
  },
  counter: {
    position: 'absolute',
    top: 8,
    right: 12,
  },
  helperText: {
    marginBottom: 12,
    marginHorizontal: 4,
  },
  suggestionsRow: {
    flexDirection: 'column',
    gap: 8,
    marginBottom: 20,
  },
  suggestionPill: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: '#F2F0EB',
  },
  keyboardCTABar: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  keyboardCTA: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
    alignItems: 'center',
  },
  actionRowStacked: {
    flexDirection: 'column',
  },
  primaryButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  secondaryButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    backgroundColor: '#F9F9F7',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    marginBottom: 20,
  },
});
