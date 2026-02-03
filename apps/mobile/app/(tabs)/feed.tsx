import { useCallback, useEffect, useState } from 'react';
import { FlatList, Image, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { log } from '@/lib/logger';
import { getErrorMessage } from '@/lib/errors';
import { getPublicRecipes, type RecipeListItem } from '@/services/recipes';
import { Screen } from '@/ui/components/Screen';
import { RecipeImage } from '@/ui/components/RecipeImage';
import { radius, spacing, typography, useTheme } from '@/ui/theme';

export default function FeedScreen() {
  const router = useRouter();
  const theme = useTheme();
  const [recipes, setRecipes] = useState<RecipeListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const data = await getPublicRecipes();
    setRecipes(data);
    data
      .map((r) => r.image_url)
      .filter((u): u is string => typeof u === 'string' && u.length > 0)
      .slice(0, 10)
      .forEach((u) => Image.prefetch(u).catch(() => {}));
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await load();
      } catch (e: unknown) {
        log.warn('Failed to load feed', { message: getErrorMessage(e) });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  return (
    <Screen padded={false}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.text }]}>Feed</Text>
        {loading ? <Text style={[styles.subtitle, { color: theme.textSecondary }]}>Loading…</Text> : null}
      </View>

      <FlatList
        data={recipes}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.list, { paddingHorizontal: spacing.md }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        removeClippedSubviews
        initialNumToRender={8}
        windowSize={10}
        maxToRenderPerBatch={10}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push(`/recipe/${item.id}`)}
            style={({ pressed }) => [
              styles.card,
              { backgroundColor: theme.surface, borderColor: theme.borderLight },
              pressed ? styles.cardPressed : null,
            ]}
          >
            <View style={styles.cardRow}>
              <RecipeImage uri={item.image_url} />
              <View style={styles.cardText}>
                <Text style={[styles.cardTitle, { color: theme.text }]}>{item.title}</Text>
                {item.description ? (
                  <Text style={[styles.cardBody, { color: theme.textSecondary }]} numberOfLines={3}>
                    {item.description}
                  </Text>
                ) : null}
              </View>
            </View>
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.md,
  },
  title: {
    ...typography.title,
  },
  subtitle: {
    marginTop: spacing.xs,
  },
  list: {
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  card: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  cardPressed: {
    transform: [{ scale: 0.99 }],
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  cardText: {
    flex: 1,
    gap: spacing.xs,
  },
  cardTitle: {
    ...typography.bodyStrong,
  },
  cardBody: {
    ...typography.body,
  },
});
