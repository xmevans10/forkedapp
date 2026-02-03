import { useCallback, useEffect, useState } from 'react';
import { FlatList, Image, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useAuth } from '@/features/auth/AuthProvider';
import { log } from '@/lib/logger';
import { getErrorMessage } from '@/lib/errors';
import { getMyDraftRecipes, getMySavedRecipes, type RecipeListItem } from '@/services/recipes';
import { Screen } from '@/ui/components/Screen';
import { RecipeImage } from '@/ui/components/RecipeImage';
import { radius, spacing, typography, useTheme } from '@/ui/theme';

type Tab = 'drafts' | 'saved';

export default function CookbookScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const theme = useTheme();

  const [tab, setTab] = useState<Tab>('drafts');
  const [items, setItems] = useState<RecipeListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    const data = tab === 'drafts' ? await getMyDraftRecipes(user.id) : await getMySavedRecipes(user.id);
    setItems(data);
    data
      .map((r) => r.image_url)
      .filter((u): u is string => typeof u === 'string' && u.length > 0)
      .slice(0, 10)
      .forEach((u) => Image.prefetch(u).catch(() => {}));
  }, [tab, user]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await load();
      } catch (e: unknown) {
        log.warn('Failed to load cookbook', { tab, message: getErrorMessage(e) });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [load, tab]);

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
        <Text style={[styles.title, { color: theme.text }]}>Cookbook</Text>
        <View style={[styles.tabs, { backgroundColor: theme.surfaceAlt }]}>
          <Pressable
            onPress={() => setTab('drafts')}
            style={[styles.tab, tab === 'drafts' ? [styles.tabActive, { backgroundColor: theme.surface }] : null]}
          >
            <Text style={[styles.tabLabel, { color: theme.textSecondary }, tab === 'drafts' ? { color: theme.text } : null]}>
              Drafts
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTab('saved')}
            style={[styles.tab, tab === 'saved' ? [styles.tabActive, { backgroundColor: theme.surface }] : null]}
          >
            <Text style={[styles.tabLabel, { color: theme.textSecondary }, tab === 'saved' ? { color: theme.text } : null]}>
              Saved
            </Text>
          </Pressable>
        </View>

        {loading ? <Text style={[styles.body, { color: theme.textSecondary }]}>Loading…</Text> : null}
      </View>

      <FlatList
        data={items}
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
                <Text style={[styles.cardMeta, { color: theme.textTertiary }]}>
                  {item.is_public ? 'Public' : 'Draft'} • {new Date(item.created_at).toLocaleDateString()}
                </Text>
              </View>
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          <Text style={[styles.body, { color: theme.textSecondary }]}>
            {tab === 'drafts' ? 'No drafts yet.' : 'No saved recipes yet.'}
          </Text>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  title: {
    ...typography.title,
  },
  body: {
    ...typography.body,
  },
  tabs: {
    flexDirection: 'row',
    marginTop: spacing.xs,
    borderRadius: radius.md,
    padding: 4,
    gap: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: radius.sm,
  },
  tabActive: {},
  tabLabel: {
    fontWeight: '700',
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
  cardMeta: {
    fontSize: 12,
    fontWeight: '600',
  },
});
