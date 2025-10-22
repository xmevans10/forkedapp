import { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, TextArea, Button } from '@components/base';
import { ExampleChips } from './ExampleChips';
import { TrendingRecipes } from './TrendingRecipes';
import { useTheme } from '@contexts';

const MAX_PROMPT_LENGTH = 500;

interface AIRecipeFormProps {
  onGenerate: (prompt: string) => Promise<void>;
  isGenerating: boolean;
  error: string | null;
  trendingRecipes: any[];
}

export function AIRecipeForm({ onGenerate, isGenerating, error, trendingRecipes }: AIRecipeFormProps) {
  const { colors } = useTheme();
  const [prompt, setPrompt] = useState('');
  const [validationError, setValidationError] = useState('');
  const [hasSelectedExample, setHasSelectedExample] = useState(false);

  // Form validation
  const isPromptValid = prompt.trim().length >= 3; // Reduced from 10 to 3 characters
  const canGenerate = isPromptValid && !isGenerating;

  const handleGenerateRecipe = async () => {
    // Clear validation error
    setValidationError('');

    // Validate input
    if (prompt.trim().length < 3) {
      setValidationError('Please enter a dish name (at least 3 characters)');
      return;
    }

    if (!canGenerate) return;

    try {
      await onGenerate(prompt.trim());
      setPrompt(''); // Clear on success
    } catch (err) {
      console.error('Generation error:', err);
    }
  };

  const handleSelectExample = (example: string) => {
    setPrompt(example);
    setHasSelectedExample(true);
    setValidationError('');
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text size="sm" style={{ color: colors.textSecondary, maxWidth: '80%' }}>
          Describe any dish — we'll create the recipe for you.
        </Text>
      </View>

      {/* Input + Button Container */}
      <View style={{ marginBottom: 24 }}>
        {/* TextArea */}
        <View style={{ marginBottom: 8 }}>
          <TextArea
            placeholder="Describe your dish"
            value={prompt}
            onChangeText={(text) => {
              setPrompt(text);
              if (text.length > 0 && hasSelectedExample) {
                setHasSelectedExample(false);
              } else if (text.length === 0) {
                setHasSelectedExample(false);
              }
              setValidationError('');
            }}
            maxLength={MAX_PROMPT_LENGTH}
            error={validationError || error || undefined}
            returnKeyType="done"
            onSubmitEditing={handleGenerateRecipe}
            accessibilityLabel="Recipe description input"
            accessibilityHint="Enter a description of the dish you want to create"
          />
        </View>

        {/* Example Chips */}
        <ExampleChips
          visible={(prompt.trim().length === 0 || hasSelectedExample) && !isGenerating}
          onSelectExample={handleSelectExample}
        />

        {/* Generate Button */}
        <View style={{ marginTop: 12 }}>
          <Button
            variant="primary"
            size="lg"
            fullWidth
            loading={isGenerating}
            disabled={!canGenerate}
            onPress={handleGenerateRecipe}
            accessibilityLabel="Create recipe button"
            accessibilityHint="Creates a recipe based on your description"
          >
            {isGenerating ? 'Creating recipe...' : 'Create recipe'}
          </Button>
        </View>
      </View>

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
  header: {
    marginBottom: 24,
  },
});
