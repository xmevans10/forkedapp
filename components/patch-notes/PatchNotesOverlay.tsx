import { useEffect, useMemo, useRef, useState } from 'react';
import { BlurView } from 'expo-blur';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Pressable,
  StyleSheet,
  View,
  ScrollView,
  Dimensions,
  FlatList,
} from 'react-native';
import { Image } from 'expo-image';
import { Text, Button } from '@components/base';
import { usePatchNotesStore } from '@stores/patchNotesStore';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_MAX_WIDTH = 480;

export function PatchNotesOverlay() {
  const { colors, theme } = useTheme();
  const {
    notes,
    isVisible,
    isLoading,
    currentIndex,
    loadLatest,
    dismissAll,
    setIndex,
  } = usePatchNotesStore();

  const [cardWidth, setCardWidth] = useState(Math.min(SCREEN_WIDTH - 32, CARD_MAX_WIDTH));
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    if (!notes.length && !isLoading) {
      loadLatest();
    }
  }, [notes.length, isLoading, loadLatest]);

  const formattedDates = useMemo(
    () =>
      notes.map((note) => {
        if (!note.updatedAt) return null;
        const parsed = new Date(note.updatedAt);
        return parsed.toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
        });
      }),
    [notes],
  );

  if (!isVisible || !notes.length) {
    return null;
  }

  const glassBorder = theme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
  const pillBackground = theme === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)';
  const cardShadow =
    theme === 'dark'
      ? {
          shadowColor: '#000',
          shadowOpacity: 0.2,
          shadowOffset: { width: 0, height: 8 },
          shadowRadius: 18,
          elevation: 8,
        }
      : {
          shadowColor: '#000',
          shadowOpacity: 0.08,
          shadowOffset: { width: 0, height: 8 },
          shadowRadius: 16,
          elevation: 6,
        };

  return (
    <SafeAreaView style={styles.overlay} edges={['top', 'bottom']}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss patch notes"
        accessibilityHint="Close the patch notes overlay"
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
        onPress={dismissAll}
      />

      <View style={styles.centerContent}>
        <BlurView intensity={60} tint={theme === 'dark' ? 'dark' : 'light'} style={styles.blurCard}>
          <LinearGradient
            colors={
              theme === 'dark'
                ? ['rgba(30,30,30,0.8)', 'rgba(30,30,30,0.6)']
                : ['rgba(255,255,255,0.9)', 'rgba(255,255,255,0.82)']
            }
            style={[styles.card, cardShadow, { borderColor: glassBorder, width: cardWidth }]}
            onLayout={({ nativeEvent }) => {
              const w = nativeEvent.layout.width;
              if (w && Math.abs(w - cardWidth) > 2) {
                setCardWidth(w);
              }
            }}
          >
            <Pressable
              accessibilityLabel="Previous note"
              accessibilityHint="Show the previous patch note"
              disabled={currentIndex === 0}
              style={[
                styles.arrowButton,
                { left: 4, opacity: currentIndex === 0 ? 0.25 : 1 },
              ]}
              onPress={() => {
                const prev = Math.max(0, currentIndex - 1);
                listRef.current?.scrollToOffset({ offset: prev * cardWidth, animated: true });
                setIndex(prev);
              }}
            >
              <Ionicons name="chevron-back" size={18} color={colors.text} />
            </Pressable>

            <Pressable
              accessibilityLabel="Next note"
              accessibilityHint="Show the next patch note"
              disabled={currentIndex === notes.length - 1}
              style={[
                styles.arrowButton,
                { right: 4, opacity: currentIndex === notes.length - 1 ? 0.25 : 1 },
              ]}
              onPress={() => {
                const next = Math.min(notes.length - 1, currentIndex + 1);
                listRef.current?.scrollToOffset({ offset: next * cardWidth, animated: true });
                setIndex(next);
              }}
            >
              <Ionicons name="chevron-forward" size={18} color={colors.text} />
            </Pressable>

            <FlatList
              ref={listRef}
              data={notes}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item) => item.id}
              onMomentumScrollEnd={(e) => {
                const nextIndex = Math.round(e.nativeEvent.contentOffset.x / cardWidth);
                setIndex(nextIndex);
              }}
              renderItem={({ item, index }) => (
                <View style={[styles.slide, { width: cardWidth }]}>
                  {item.imageUrl ? (
                    <Image
                      source={{ uri: item.imageUrl }}
                      style={styles.heroImage}
                      contentFit="cover"
                      transition={250}
                    />
                  ) : null}

                  <View style={styles.header}>
                    <View style={styles.pillRow}>
                      {item.version ? (
                        <View style={[styles.pill, { borderColor: glassBorder, backgroundColor: pillBackground }]}>
                          <Text weight="medium" size="xs" color="textSecondary" style={{ letterSpacing: 0.2 }}>
                            {`v${item.version}`}
                          </Text>
                        </View>
                      ) : null}
                      {formattedDates[index] ? (
                        <View style={[styles.pill, { borderColor: glassBorder, backgroundColor: pillBackground }]}>
                          <Text weight="medium" size="xs" color="textSecondary" style={{ letterSpacing: 0.2 }}>
                            {formattedDates[index]}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text
                      weight="bold"
                      size="lg"
                      style={{ color: colors.text, letterSpacing: -0.2 }}
                      accessibilityRole="header"
                    >
                      {item.title}
                    </Text>
                  </View>

                  <ScrollView
                    style={styles.body}
                    contentContainerStyle={{ gap: 8, paddingBottom: 8 }}
                    showsVerticalScrollIndicator={false}
                  >
                    {item.body
                      .split('\n')
                      .filter(Boolean)
                      .map((line) => (
                        <Text key={line} size="sm" color="textSecondary" style={{ lineHeight: 20 }}>
                          {line}
                        </Text>
                      ))}
                  </ScrollView>
                </View>
              )}
            />

            <View style={styles.dotsRow}>
              {notes.map((note, idx) => (
                <View
                  key={note.id}
                  style={[
                    styles.dot,
                    idx === currentIndex
                      ? { backgroundColor: colors.accentPrimary, width: 18 }
                      : { backgroundColor: 'rgba(255,255,255,0.35)' },
                  ]}
                />
              ))}
            </View>

            <Button
              accessibilityLabel="Dismiss patch notes"
              accessibilityHint="Close these updates"
              onPress={dismissAll}
              fullWidth
              variant="primary"
            >
              Got it
            </Button>
          </LinearGradient>
        </BlurView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 999,
  },
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  blurCard: {
    width: '100%',
    maxWidth: CARD_MAX_WIDTH,
    borderRadius: 22,
    overflow: 'hidden',
  },
  card: {
    borderWidth: 1,
    padding: 14,
    gap: 14,
    borderRadius: 22,
  },
  arrowButton: {
    position: 'absolute',
    top: '45%',
    zIndex: 5,
    height: 32,
    width: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.04)',
  },
  slide: {
    gap: 12,
  },
  header: {
    gap: 6,
  },
  pillRow: {
    flexDirection: 'row',
    gap: 6,
  },
  pill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  heroImage: {
    width: '100%',
    height: 150,
    borderRadius: 14,
    overflow: 'hidden',
  },
  body: {
    maxHeight: 210,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    height: 6,
    borderRadius: 999,
    width: 8,
  },
});

