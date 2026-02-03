import { useCallback, useEffect, useState } from 'react';
import { Alert, Share, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { log } from '@/lib/logger';
import { getErrorMessage } from '@/lib/errors';
import { useAuth } from '@/features/auth/AuthProvider';
import { Button } from '@/ui/components/Button';
import { Screen } from '@/ui/components/Screen';
import { RecipeImage } from '@/ui/components/RecipeImage';
import {
  getRecipeById,
  isRecipeLiked,
  isRecipeSaved,
  publishRecipe,
  toggleLike,
  toggleSave,
  type RecipeRow,
} from '@/services/recipes';
import { getRecipeShareUrl } from '@/services/share';
import { spacing, typography, useTheme } from '@/ui/theme';

export default function RecipeDetailScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const recipeId = params.id;
  const { user } = useAuth();
  const theme = useTheme();

  const [recipe, setRecipe] = useState<RecipeRow | null>(null);
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const data = await getRecipeById(recipeId);
    if (!data) return null;

    if (user) {
      const [l, s] = await Promise.allSettled([
        isRecipeLiked(recipeId, user.id),
        isRecipeSaved(recipeId, user.id),
      ]);

      return {
        recipe: data,
        liked: l.status === 'fulfilled' ? l.value : false,
        saved: s.status === 'fulfilled' ? s.value : false,
      };
    }

    return { recipe: data, liked: false, saved: false };
  }, [recipeId, user]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await load();
        if (!result || cancelled) return;
        setRecipe(result.recipe);
        setLiked(result.liked);
        setSaved(result.saved);
      } catch (e: unknown) {
        log.warn('Failed to load recipe', { recipeId, message: getErrorMessage(e) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [load, recipeId]);

  const onToggleLike = async () => {
    if (!user) return;
    const next = !liked;
    setLiked(next);
    try {
      await toggleLike(recipeId, user.id, next);
    } catch (e: unknown) {
      setLiked(!next);
      Alert.alert('Could not update like', getErrorMessage(e));
    }
  };

  const onToggleSave = async () => {
    if (!user) return;
    const next = !saved;
    setSaved(next);
    try {
      await toggleSave(recipeId, user.id, next);
    } catch (e: unknown) {
      setSaved(!next);
      Alert.alert('Could not update save', getErrorMessage(e));
    }
  };

  const onShare = async () => {
    const url = getRecipeShareUrl(recipeId);
    if (!url) {
      Alert.alert('Share unavailable', 'Missing Supabase configuration.');
      return;
    }
    await Share.share({ url });
  };

  const onPublish = async () => {
    if (!recipe) return;
    setBusy(true);
    try {
      await publishRecipe(recipe.id);
      const result = await load();
      if (result) {
        setRecipe(result.recipe);
        setLiked(result.liked);
        setSaved(result.saved);
      }
      Alert.alert('Published', 'Your recipe is now visible on the feed.');
    } catch (e: unknown) {
      Alert.alert('Publish failed', getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!recipe) {
    return (
      <Screen>
        <Text style={[styles.title, { color: theme.text }]}>Recipe</Text>
        <Text style={[styles.body, { color: theme.textSecondary }]}>Loading…</Text>
      </Screen>
    );
  }

  const canPublish = !!user && recipe.user_id === user.id && !recipe.is_public;
  const ingredients = Array.isArray(recipe.ingredients) ? (recipe.ingredients as unknown[]) : [];
  const steps = Array.isArray(recipe.steps) ? (recipe.steps as unknown[]) : [];

  const formatIngredientLine = (item: unknown): string => {
    if (typeof item === 'string') return item;
    if (typeof item !== 'object' || item === null) return '';
    const obj = item as Record<string, unknown>;
    const name = typeof obj.name === 'string' ? obj.name : typeof obj.item === 'string' ? obj.item : '';
    const amount = typeof obj.amount === 'string' ? obj.amount : '';
    const unit = typeof obj.unit === 'string' ? obj.unit : '';
    return [amount, unit, name].filter(Boolean).join(' ').trim();
  };

  const formatStep = (step: unknown): string => {
    if (typeof step === 'string') return step;
    if (typeof step !== 'object' || step === null) return '';
    const obj = step as Record<string, unknown>;
    if (typeof obj.instruction === 'string') return obj.instruction;
    if (typeof obj.text === 'string') return obj.text;
    return '';
  };

  return (
    <Screen>
      {recipe.image_url ? <RecipeImage uri={recipe.image_url} variant="hero" /> : null}
      <Text style={[styles.title, { color: theme.text }]}>{recipe.title}</Text>
      {recipe.description ? (
        <Text style={[styles.body, { color: theme.textSecondary }]}>{recipe.description}</Text>
      ) : null}
      <Text style={[styles.meta, { color: theme.textTertiary }]}>
        Created: {new Date(recipe.created_at).toLocaleString()}
      </Text>

      <View style={styles.actions}>
        <Button title={liked ? 'Unlike' : 'Like'} onPress={onToggleLike} disabled={!user} variant="secondary" />
        <Button title={saved ? 'Unsave' : 'Save'} onPress={onToggleSave} disabled={!user} variant="secondary" />
        <Button title="Share" onPress={onShare} />
      </View>

      {canPublish ? <Button title={busy ? 'Publishing…' : 'Publish to feed'} onPress={onPublish} disabled={busy} /> : null}

      <Text style={[styles.sectionTitle, { color: theme.text }]}>Ingredients</Text>
      {ingredients.length > 0 ? (
        ingredients.map((item, idx) => {
          const line = formatIngredientLine(item);
          return (
            <Text key={`ing-${idx}`} style={[styles.listItem, { color: theme.textSecondary }]}>
              • {line || '—'}
            </Text>
          );
        })
      ) : (
        <Text style={[styles.body, { color: theme.textSecondary }]}>No ingredients.</Text>
      )}

      <Text style={[styles.sectionTitle, { color: theme.text }]}>Steps</Text>
      {steps.length > 0 ? (
        steps.map((step, idx) => {
          const text = formatStep(step);
          return (
            <Text key={`step-${idx}`} style={[styles.listItem, { color: theme.textSecondary }]}>
              {idx + 1}. {text || '—'}
            </Text>
          );
        })
      ) : (
        <Text style={[styles.body, { color: theme.textSecondary }]}>No steps.</Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    ...typography.h2,
  },
  body: {
    ...typography.body,
  },
  meta: {
    fontSize: 12,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
    flexWrap: 'wrap',
  },
  sectionTitle: {
    marginTop: spacing.lg,
    ...typography.bodyStrong,
  },
  listItem: {
    marginTop: spacing.sm,
    fontSize: 15,
    lineHeight: 20,
  },
});
