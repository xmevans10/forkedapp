import { useState, useRef } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Text } from '@components/base';
import { TrendingRecipes } from './TrendingRecipes';
import { useTheme } from '@contexts';
import { RANDOM_PROMPTS } from '@constants/randomPrompts';
import { sanitizeInput } from '@utils';
import * as Haptics from 'expo-haptics';

interface ComposeFormProps {
  onGenerate: (prompt: string, imageStyle: string) => Promise<void>;
  isGenerating: boolean;
  error: string | null;
  latestRecipes?: any[];
  onRefreshLatestRecipes?: () => Promise<void>;
}

const ALL_IMAGE_STYLES = [
  { id: 'professional', label: 'Professional' },
  { id: 'cartoon', label: 'Cartoon' },
  { id: 'disposable-camera', label: 'Disposable' },
  { id: 'sketchbook', label: 'Sketch' },
  { id: 'watercolor', label: 'Watercolor' },
  { id: 'vintage', label: 'Vintage' },
  { id: 'minimalist', label: 'Minimalist' },
];

export function ComposeForm({ onGenerate, isGenerating, error, latestRecipes = [], onRefreshLatestRecipes }: ComposeFormProps) {
  const { colors } = useTheme();
  const [prompt, setPrompt] = useState('');
  const [selectedImageStyle, setSelectedImageStyle] = useState('professional');
  const [validationError, setValidationError] = useState('');
  const [characterCount, setCharacterCount] = useState(0);
  const inputRef = useRef<TextInput>(null);
  const scrollViewRef = useRef<ScrollView>(null);

  const isPromptValid = prompt.trim().length >= 3;
  const MAX_PROMPT_LENGTH = 500;

  const handleFeelingLucky = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const randomPrompt = RANDOM_PROMPTS[Math.floor(Math.random() * RANDOM_PROMPTS.length)];
    setPrompt(randomPrompt);
    setValidationError('');
    inputRef.current?.focus();
  };

  const handlePromptChange = (text: string) => {
    setPrompt(text);
    setCharacterCount(text.length);
    setValidationError('');
  };

  const handleImageStyleChange = (styleId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedImageStyle(styleId);
  };

  const handleGenerate = async () => {
    setValidationError('');

    if (prompt.trim().length < 3) {
      setValidationError('tell us what you want to make (at least 3 characters)');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }

    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const safePrompt = sanitizeInput(prompt, MAX_PROMPT_LENGTH);
      if (safePrompt.length < 3) {
        setValidationError('prompt needs a bit more detail after removing unsafe characters.');
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        return;
      }
      await onGenerate(safePrompt, selectedImageStyle);
      setPrompt('');
      setCharacterCount(0);
    } catch (err: any) {
      console.error('Generation error:', err);
      setValidationError('failed to create recipe. please try again.');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        ref={scrollViewRef}
        scrollEnabled={true}
        showsVerticalScrollIndicator={false}
        bounces={true}
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Input Card Section with Lucky Button */}
        <View style={styles.inputSection}>
          <View
            style={[
              styles.inputCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <TextInput
              ref={inputRef}
              placeholder="what do you want to eat?"
              placeholderTextColor={colors.textTertiary}
              value={prompt}
              onChangeText={handlePromptChange}
              multiline
              maxLength={MAX_PROMPT_LENGTH}
              style={[styles.input, { color: colors.text }]}
              returnKeyType="done"
              onSubmitEditing={handleGenerate}
              editable={!isGenerating}
              autoFocus
            />

            {/* Actions Row: Lucky + Generate */}
            <View style={styles.actionsRow}>
              {/* I'm Feeling Lucky Button */}
              <TouchableOpacity
                onPress={handleFeelingLucky}
                disabled={isGenerating}
                style={styles.luckyButtonActionContainer}
                activeOpacity={0.7}
                accessibilityLabel="i'm feeling lucky"
              >
                <View style={styles.luckyButton}>
                  <View style={styles.luckyButtonShine} />
                <Text size="xs" weight="semibold" style={{ color: '#333', zIndex: 2 }}>
                  I'm Feeling Lucky
                </Text>
                </View>
              </TouchableOpacity>

              {/* Generate Recipe Button */}
              <TouchableOpacity
                onPress={handleGenerate}
                disabled={!isPromptValid || isGenerating}
                style={[
                  styles.generateButtonInline,
                  {
                    backgroundColor:
                      isPromptValid && !isGenerating
                        ? colors.accentPrimary
                        : '#E0E0E0',
                  },
                ]}
                activeOpacity={0.8}
                accessibilityLabel="generate recipe"
                accessibilityHint="creates an AI-generated recipe based on your prompt"
              >
                {isGenerating ? (
                  <View style={styles.loadingContainer}>
                    <ActivityIndicator size="small" color="white" />
                    <Text
                      size="xs"
                      weight="semibold"
                      style={{ color: 'white', marginLeft: 8 }}
                    >
                      Generating…
                    </Text>
                  </View>
                ) : (
                  <Text size="xs" weight="semibold" style={{ color: 'white' }}>
                    Generate recipe
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {characterCount > 0 && characterCount > MAX_PROMPT_LENGTH * 0.8 && (
            <Text size="xs" style={[styles.counter, { color: colors.textSecondary }]}>
              {characterCount}/{MAX_PROMPT_LENGTH}
            </Text>
          )}
        </View>

        {/* Error Message */}
        {(validationError || error) && (
          <View style={[styles.errorContainer, { backgroundColor: colors.error }]}>
            <Text size="xs" style={{ color: 'white' }}>
              {validationError || error}
            </Text>
          </View>
        )}

        {/* Image Style Selector - Horizontal Scrollable */}
        <View style={styles.styleSection}>
          <Text size="sm" weight="semibold" style={[styles.styleLabel, { color: colors.text }]}>
            Image Style
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.styleListContainer}
          >
            {ALL_IMAGE_STYLES.map((style) => (
              <TouchableOpacity
                key={style.id}
                onPress={() => handleImageStyleChange(style.id)}
                disabled={isGenerating}
                style={[
                  styles.styleChip,
                  {
                    backgroundColor:
                      selectedImageStyle === style.id
                        ? colors.accentPrimary
                        : colors.card,
                    borderColor: colors.border,
                  },
                ]}
                activeOpacity={0.8}
              >
                <Text
                  size="xs"
                  weight={selectedImageStyle === style.id ? 'semibold' : 'medium'}
                  style={{
                    color: selectedImageStyle === style.id ? 'white' : colors.text,
                  }}
                >
                  {style.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Trending Recipes */}
        {latestRecipes.length > 0 && (
          <View style={styles.trendingSection}>
            <View
              style={[
                styles.trendingDivider,
                { backgroundColor: colors.divider },
              ]}
            />
            <TrendingRecipes recipes={latestRecipes} onRefresh={onRefreshLatestRecipes} />
          </View>
        )}
      </ScrollView>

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
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 32,
    paddingBottom: 140,
  },
  inputSection: {
    marginBottom: 24,
  },
  inputCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    paddingRight: 12,
    minHeight: 180,
    marginBottom: 8,
    position: 'relative',
    overflow: 'visible',
  },
  input: {
    fontSize: 16,
    fontWeight: '400',
    lineHeight: 22,
    fontFamily: 'DMSans_400Regular',
    marginBottom: 16,
    minHeight: 104,
  },
  luckyButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(0, 0, 0, 0.15)',
    backgroundColor: 'rgba(255, 255, 255, 0.6)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  luckyButtonShine: {
    position: 'absolute',
    top: 2,
    left: 2,
    right: 2,
    height: 8,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
  },
  counter: {
    marginTop: 8,
    textAlign: 'right',
  },
  errorContainer: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    marginBottom: 24,
  },
  styleSection: {
    marginBottom: 24,
  },
  styleLabel: {
    marginBottom: 12,
  },
  styleListContainer: {
    paddingRight: 16,
    gap: 8,
  },
  styleChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
  },
  trendingSection: {
    marginTop: 12,
    marginBottom: 24,
  },
  trendingDivider: {
    height: 1,
    marginBottom: 24,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    gap: 12,
  },
  luckyButtonActionContainer: {
    width: 140,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  generateButtonInline: {
    flex: 1,
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
});
