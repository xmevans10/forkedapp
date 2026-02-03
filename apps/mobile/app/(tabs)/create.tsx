import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useAuth } from '@/features/auth/AuthProvider';
import { Button } from '@/ui/components/Button';
import { Screen } from '@/ui/components/Screen';
import { TextField } from '@/ui/components/TextField';
import { generateRecipeText } from '@/services/generation';
import { createDraftRecipe } from '@/services/recipes';
import { AppError, getErrorMessage } from '@/lib/errors';
import { spacing, typography, useTheme } from '@/ui/theme';

export default function CreateScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const theme = useTheme();

  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);

  const onGenerate = async () => {
    if (!user) return;
    const trimmed = prompt.trim();
    if (!trimmed) {
      Alert.alert('Add a prompt', 'Describe what you want to cook.');
      return;
    }

    setBusy(true);
    try {
      const generated = await generateRecipeText(trimmed);
      const recipeId = await createDraftRecipe({
        userId: user.id,
        prompt: trimmed,
        title: generated.title,
        description: generated.description ?? null,
        ingredients: generated.ingredients,
        steps: generated.steps,
        style: generated.style,
        dietaryTags: generated.dietaryTags,
        prepTime: generated.prepTime,
        cookTime: generated.cookTime,
        servings: generated.servings,
      });

      setPrompt('');
      router.push(`/recipe/${recipeId}`);
    } catch (e: unknown) {
      if (e instanceof AppError) {
        if (e.code === 'quota-exceeded' || e.code === 'billing-delinquent') {
          Alert.alert('Upgrade required', e.message, [
            { text: 'Not now', style: 'cancel' },
            { text: 'Upgrade', onPress: () => router.push('/paywall') },
          ]);
          return;
        }

        if (e.code === 'rate-limited') {
          Alert.alert('Try again soon', e.message);
          return;
        }
      }

      Alert.alert('Generation failed', getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Text style={[styles.title, { color: theme.text }]}>Create</Text>
      <Text style={[styles.body, { color: theme.textSecondary }]}>
        Describe a dish and we’ll generate a recipe draft.
      </Text>

      <View style={styles.form}>
        <TextField
          label="Prompt"
          value={prompt}
          onChangeText={setPrompt}
          placeholder="e.g. spicy peanut noodles with tofu, 20 minutes"
          autoCapitalize="sentences"
          multiline
          numberOfLines={5}
        />
        <Button title={busy ? 'Generating…' : 'Generate recipe'} onPress={onGenerate} disabled={busy} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    ...typography.title,
  },
  body: {
    ...typography.body,
  },
  form: {
    marginTop: spacing.md,
    gap: spacing.md,
  },
});
