import { useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Text, TextArea } from '@components/base';
import { TrendingRecipes } from './TrendingRecipes';
import { ImageStyleSelector } from './ImageStyleSelector';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores';
import { RANDOM_PROMPTS } from '@constants';

const MAX_PROMPT_LENGTH = 500;

interface AIRecipeFormProps {
  onGenerate: (prompt: string, imageStyle: string) => Promise<void>;
  isGenerating: boolean;
  error: string | null;
  trendingRecipes: any[];
}

export function AIRecipeForm({ onGenerate, isGenerating, error, trendingRecipes }: AIRecipeFormProps) {
  const { colors } = useTheme();
  const [prompt, setPrompt] = useState('');
  const [validationError, setValidationError] = useState('');
  const [selectedImageStyle, setSelectedImageStyle] = useState('professional');

  // Form validation
  const isPromptValid = prompt.trim().length >= 3; // Reduced from 10 to 3 characters
  const canGenerate = isPromptValid && !isGenerating;

  const handleGenerateRecipe = async () => {
    // Clear validation error
    setValidationError('');

    // Validate input
    if (prompt.trim().length < 3) {
      setValidationError('tell us what you want to make (at least 3 characters)');
      return;
    }

    if (!canGenerate) return;

    try {
      await onGenerate(prompt.trim(), selectedImageStyle);
      setPrompt(''); // Clear on success
    } catch (err: any) {
      console.error('Generation error:', err);
      setValidationError('Failed to create recipe. Please try again.');
    }
  };

  const handleFeelingLucky = () => {
    // Randomly select a prompt from the array
    const randomIndex = Math.floor(Math.random() * RANDOM_PROMPTS.length);
    const randomPrompt = RANDOM_PROMPTS[randomIndex];
    
    // Set the prompt and clear any validation errors
    setPrompt(randomPrompt);
    setValidationError('');
  };


  return (
    <View style={styles.container}>
      {/* Input + Button Container */}
      <View style={{ marginBottom: 8 }}>
        {/* TextArea with buttons inside */}
        <View style={{ marginBottom: 8 }}>
          <TextArea
            placeholder="watcha wanna eat?"
            value={prompt}
            onChangeText={(text) => {
              setPrompt(text);
              setValidationError('');
            }}
            maxLength={MAX_PROMPT_LENGTH}
            showCounter={true}
            error={validationError || error || undefined}
            returnKeyType="done"
            onSubmitEditing={handleGenerateRecipe}
            accessibilityLabel="Recipe description input"
            accessibilityHint="Enter a description of the dish you want to create"
          >
            {/* Button Row: INSIDE the chatbox */}
            <View style={styles.buttonRow}>
              {/* I'm Feeling Lucky Button - Secondary style */}
              <TouchableOpacity
                onPress={handleFeelingLucky}
                disabled={isGenerating}
                style={[
                  styles.secondaryButton,
                  { 
                    backgroundColor: '#F9F9F7', // Same as home page background
                    borderColor: colors.border,
                    opacity: isGenerating ? 0.3 : 1 
                  }
                ]}
                activeOpacity={isGenerating ? 1 : 0.7}
                accessibilityLabel="I'm feeling lucky button"
                accessibilityHint="Fills the input with a random recipe idea"
              >
                <Text size="xs" style={{ color: colors.accentSecondary, fontWeight: '500' }}>
                  i'm feeling lucky
                </Text>
              </TouchableOpacity>

              {/* Create Recipe Button */}
              <TouchableOpacity
                onPress={canGenerate ? handleGenerateRecipe : undefined}
                disabled={!canGenerate}
                style={[
                  styles.createButton,
                  {
                    backgroundColor: colors.accentPrimary, // Darker green - same as focus border color
                    opacity: 1, // Always fully opaque
                  }
                ]}
                activeOpacity={0.8}
                accessibilityLabel="Create recipe button"
                accessibilityHint="Creates a recipe based on your description"
              >
                {isGenerating ? (
                  <View style={styles.loadingContainer}>
                    <ActivityIndicator size="small" color="white" />
                    <Text size="xs" style={{ color: 'white', marginLeft: 6, fontWeight: '600' }}>
                      creating recipe...
                    </Text>
                  </View>
                ) : (
                  <Text size="xs" style={{ color: 'white', fontWeight: '600' }}>
                    create recipe
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </TextArea>
        </View>
      </View>

      {/* Image Style Selector */}
      <ImageStyleSelector
        selectedStyle={selectedImageStyle}
        onStyleChange={setSelectedImageStyle}
      />

      {/* Trending Recipes */}
      {!isGenerating && (
        <TrendingRecipes recipes={trendingRecipes} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 12,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    minHeight: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
