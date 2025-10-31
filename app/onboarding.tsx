import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, SafeAreaView, Dimensions, FlatList, Pressable, Image, Animated, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores';
import { spacing } from '@constants';
import { colors } from '@constants/colors';
import { Text } from '@components/base';
import { RecipeCard, RecipeCardSkeleton, type Recipe } from '@components/recipe';
import { getRecipeById, getUserRecipes as getUserRecipesService } from '@services/recipes';
import { getUserByUsername } from '@services/user';
import { logTelemetry } from '@utils/telemetry';
import {
  requestNotificationPermissions,
  registerForPushNotifications,
  storeDeviceToken,
  initializePushNotifications,
  type NotificationPermissionStatus
} from '@services/pushNotifications';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type SlideKey = 'welcome' | 'what-is-forked' | 'ai-share' | 'discover' | 'notifications' | 'get-started';

interface SlideConfig {
  key: SlideKey;
  title: string;
  subtitle?: string;
}

export default function OnboardingScreen() {
  const router = useRouter();
  const { colors: theme } = useTheme();
  const { completeOnboarding, hasCompletedOnboarding, user } = useAuthStore();
  const [currentIndex, setCurrentIndex] = useState(0);
  const listRef = useRef<FlatList<SlideConfig>>(null);
  const insets = useSafeAreaInsets();
  const [aiTypedOnce, setAiTypedOnce] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermissionStatus>('not-determined');

  const slides: SlideConfig[] = useMemo(
    () => [
      { key: 'welcome', title: 'Welcome to Forked', subtitle: 'Discover, create, and share recipes you\'ll love.' },
      { key: 'what-is-forked', title: 'Forked is your AI sous‑chef', subtitle: 'Fast, smart help for everyday cooking.' },
      { key: 'ai-share', title: 'Generate recipes with AI', subtitle: 'Share to your network.' },
      { key: 'discover', title: 'Discover delightful dishes', subtitle: 'See what the community is cooking.' },
      { key: 'notifications', title: 'Stay connected', subtitle: 'Get notified about likes, comments, and new recipes.' },
      { key: 'get-started', title: "Let's get started", subtitle: undefined },
    ],
    []
  );

  const isLast = currentIndex === slides.length - 1;

  // Initialize push notifications
  useEffect(() => {
    initializePushNotifications().catch(error => {
      console.error('Failed to initialize push notifications in onboarding:', error);
    });
  }, []);

  // Handle notification permission request
  const handleNotificationPermission = useCallback(async () => {
    try {
      const permission = await requestNotificationPermissions();
      setNotificationPermission(permission);

      if (permission === 'granted') {
        const token = await registerForPushNotifications();
        if (token) {
          const { user } = useAuthStore.getState();
          if (user) {
            await storeDeviceToken(user.id, token);
          }
        }
      }
    } catch (error) {
      console.error('Error handling notification permission:', error);
    }
  }, []);

  // Navigate away when onboarding is completed
  useEffect(() => {
    if (hasCompletedOnboarding) {
      // If user is logged in, go to tabs; otherwise go to auth
      if (user) {
        router.replace('/(tabs)');
      } else {
        router.replace('/auth');
      }
    }
  }, [hasCompletedOnboarding, router, user]);

  const handleComplete = useCallback(async () => {
    try {
      logTelemetry('onboarding_complete', { index: currentIndex });
      
      if (user) {
        // User is logged in - update database
        const { error } = await completeOnboarding();
        if (error) {
          console.error('Failed to complete onboarding:', error);
          return;
        }
      } else {
        // User is not logged in - store in AsyncStorage
        await AsyncStorage.setItem('hasCompletedOnboarding', 'true');
        useAuthStore.getState().setHasCompletedOnboarding(true);
        // Navigate to auth page
        router.replace('/auth');
      }
    } catch (error) {
      console.error('Error completing onboarding:', error);
    }
  }, [completeOnboarding, currentIndex, user, router]);

  const goTo = (index: number) => {
    if (index >= 0 && index < slides.length) {
      listRef.current?.scrollToIndex({ index, animated: true });
    }
  };

  const goNext = () => {
    console.log('goNext called, currentIndex:', currentIndex, 'isLast:', isLast);
    if (!isLast) {
      logTelemetry('onboarding_continue', { from_index: currentIndex });
      goTo(currentIndex + 1);
      return;
    }
    handleComplete();
  };

  const goPrev = () => {
    console.log('goPrev called, currentIndex:', currentIndex);
    if (currentIndex > 0) {
      logTelemetry('onboarding_back', { from_index: currentIndex });
      goTo(currentIndex - 1);
    }
  };

  const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
    if (viewableItems?.length) {
      const newIndex = viewableItems[0].index ?? 0;
      setCurrentIndex(newIndex);
    }
  }).current;

  const viewConfigRef = useRef({ viewAreaCoveragePercentThreshold: 60 });

  const renderItem = ({ item }: { item: SlideConfig }) => {
    switch (item.key) {
      case 'welcome':
        return (
          <View style={styles.slide}>
            <View style={styles.hero}>
              <Image source={require('../assets/icon.png')} style={styles.brandIcon} resizeMode="contain" />
            </View>
            <View style={styles.content}>
              <Text size="xxl" weight="bold" lowercase style={[styles.title, { color: theme.accentPrimary }]}>
                {item.title}
              </Text>
              {item.subtitle ? (
                <Text size="lg" weight="regular" lowercase style={[styles.subtitle, { color: theme.textSecondary }]}>
                  {item.subtitle}
                </Text>
              ) : null}
            </View>
          </View>
        );
      case 'what-is-forked':
        return (
          <View style={styles.slide}>
            <View style={styles.iconPill}> 
              <Ionicons name="sparkles" size={56} color={theme.accentPrimary} />
            </View>
            <View style={styles.content}>
              <Text size="xxl" weight="bold" lowercase style={[styles.title, { color: theme.accentPrimary }]}>
                {item.title}
              </Text>
              {item.subtitle ? (
                <Text size="lg" weight="regular" lowercase style={[styles.subtitle, { color: theme.textSecondary }]}>
                  {item.subtitle}
                </Text>
              ) : null}
            </View>
          </View>
        );
      case 'ai-share':
        return <AISlide
          key={`ai-slide-${currentIndex}`} // Force remount when slide becomes active
          typedOnce={aiTypedOnce}
          setTypedOnce={setAiTypedOnce}
        />;
      case 'discover':
        return <DiscoverSlide />;
      case 'notifications':
        return (
          <View style={styles.slide}>
            <View style={styles.iconPill}>
              <Ionicons name="notifications" size={56} color={theme.accentPrimary} />
            </View>
            <View style={styles.content}>
              <Text size="xxl" weight="bold" lowercase style={[styles.title, { color: theme.accentPrimary }]}>
                {item.title}
              </Text>
              {item.subtitle ? (
                <Text size="lg" weight="regular" lowercase style={[styles.subtitle, { color: theme.textSecondary }]}>
                  {item.subtitle}
                </Text>
              ) : null}
              <View style={styles.notificationActions}>
                {notificationPermission === 'not-determined' ? (
                  <Pressable
                    style={[styles.notificationButton, { backgroundColor: theme.accentPrimary }]}
                    onPress={handleNotificationPermission}
                  >
                    <Ionicons name="notifications" size={20} color="#FFFFFF" />
                    <Text size="base" weight="medium" style={{ color: '#FFFFFF', marginLeft: 8 }}>
                      Enable notifications
                    </Text>
                  </Pressable>
                ) : notificationPermission === 'granted' ? (
                  <View style={[styles.notificationStatus, { backgroundColor: theme.success || '#4CAF50' }]}>
                    <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
                    <Text size="base" weight="medium" style={{ color: '#FFFFFF', marginLeft: 8 }}>
                      Notifications enabled
                    </Text>
                  </View>
                ) : (
                  <View style={[styles.notificationStatus, { backgroundColor: theme.textSecondary }]}>
                    <Ionicons name="close-circle" size={20} color="#FFFFFF" />
                    <Text size="sm" weight="regular" style={{ color: '#FFFFFF', marginLeft: 8 }}>
                      Notifications disabled
                    </Text>
                  </View>
                )}
                <Text size="sm" weight="regular" style={[styles.notificationNote, { color: theme.textSecondary }]}>
                  You can change this later in settings
                </Text>
              </View>
            </View>
          </View>
        );
      case 'get-started':
        return (
          <View style={styles.slide}>
            <View style={styles.iconPillLarge}> 
              <Ionicons name="rocket" size={72} color={theme.accentPrimary} />
            </View>
            <View style={styles.content}>
              <Text size="xxl" weight="bold" lowercase style={[styles.title, { color: theme.accentPrimary }]}>
                let's get started
              </Text>
            </View>
          </View>
        );
      default:
        return null;
    }
  };

  return (
    <Pressable
      style={[styles.container, { backgroundColor: theme.background }]}
      onLongPress={() => {
        console.log('Long press detected - skipping to end');
        goTo(slides.length - 1);
      }}
    >
      <SafeAreaView style={{ flex: 1 }}>
      <View style={styles.headerRow}>
        {currentIndex < slides.length - 1 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="skip onboarding"
            onPress={() => {
              logTelemetry('onboarding_skip', { index: currentIndex });
              handleComplete();
            }}
            style={styles.skipButton}
          >
            <Text size="base" weight="medium" lowercase style={{ color: theme.textSecondary }}>skip</Text>
          </Pressable>
        ) : (
          <View style={styles.skipButton} />
        )}
      </View>

      <View style={styles.dotsRow}>
        {slides.map((_, i) => (
          <View
            key={i}
            style={[
              styles.dot,
              { backgroundColor: i === currentIndex ? theme.accentPrimary : theme.border },
              i === currentIndex && styles.dotActive,
            ]}
          />
        ))}
      </View>

      <FlatList
        ref={listRef}
        data={slides}
        keyExtractor={(i) => i.key}
        renderItem={renderItem}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewConfigRef.current}
        getItemLayout={(_, index) => ({ length: SCREEN_WIDTH, offset: SCREEN_WIDTH * index, index })}
        onMomentumScrollEnd={({ nativeEvent }) => {
          // Let onViewableItemsChanged handle index updates to avoid conflicts
          const idx = Math.round(nativeEvent.contentOffset.x / SCREEN_WIDTH);
          logTelemetry('onboarding_view', { index: idx, key: slides[idx]?.key });
        }}
        initialScrollIndex={0}
        onScrollToIndexFailed={(info) => {
          console.warn('Scroll to index failed:', info);
        }}
      />

      {/* Navigation Arrows */}
      {currentIndex > 0 && (
        <Pressable
          style={[styles.navArrow, styles.navArrowLeft, { backgroundColor: theme.backgroundSecondary }]}
          onPress={goPrev}
          accessibilityRole="button"
          accessibilityLabel="previous slide"
        >
          <Ionicons name="chevron-back" size={24} color={theme.text} />
        </Pressable>
      )}
      
      {!isLast && (
        <Pressable
          style={[styles.navArrow, styles.navArrowRight, { backgroundColor: theme.backgroundSecondary }]}
          onPress={goNext}
          accessibilityRole="button"
          accessibilityLabel="next slide"
        >
          <Ionicons name="chevron-forward" size={24} color={theme.text} />
        </Pressable>
      )}
      
      {isLast && (
        <Pressable
          style={[styles.navArrow, styles.navArrowRight, { backgroundColor: theme.accentPrimary }]}
          onPress={handleComplete}
          accessibilityRole="button"
          accessibilityLabel="complete onboarding"
        >
          <Ionicons name="checkmark" size={24} color="#FFFFFF" />
        </Pressable>
      )}
      </SafeAreaView>
    </Pressable>
  );
}

function TypingText({ text, color, onDone }: { text: string; color: string; onDone?: () => void }) {
  const [display, setDisplay] = useState('');
  const onDoneRef = useRef(onDone);
  const counterRef = useRef(0);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    let mounted = true;
    counterRef.current = 0;
    setDisplay('');

    // Start typing after delay
    const startTimeoutId = setTimeout(() => {
      if (!mounted) return;

      const intervalId = setInterval(() => {
        if (!mounted) {
          clearInterval(intervalId);
          return;
        }

        counterRef.current += 1;
        const newDisplay = text.slice(0, counterRef.current);
        setDisplay(newDisplay);

        if (counterRef.current >= text.length) {
          clearInterval(intervalId);
          onDoneRef.current?.();
        }
      }, 43); // 24 chars × 43ms = ~1,032ms total typing duration

      return () => clearInterval(intervalId);
    }, 50);

    return () => {
      mounted = false;
      clearTimeout(startTimeoutId);
    };
  }, [text]);

  return (
    <Text size="base" weight="regular" style={{ color }} accessibilityRole="text">
      {display}
    </Text>
  );
}

function RecipeDetailsCard({ recipe }: { recipe: Recipe }) {
  const { colors: theme } = useTheme();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideAnim]);

  const ingredients = (recipe as any).ingredients || [];
  const steps = (recipe as any).steps || [];

  if (ingredients.length === 0 && steps.length === 0) {
    return null;
  }

  return (
    <Animated.View 
      style={[
        styles.detailsCard, 
        { 
          backgroundColor: theme.backgroundSecondary, 
          borderColor: theme.border,
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        }
      ]}
    >
      {ingredients.length > 0 && (
        <View>
          <Text size="sm" weight="bold" style={{ color: theme.text, marginBottom: spacing.md }}>
            ingredients
          </Text>
          <View style={{ gap: spacing.sm, marginBottom: ingredients.length > 0 && steps.length > 0 ? spacing.lg : 0 }}>
            {ingredients.slice(0, 4).map((ingredient: string, index: number) => (
              <View key={index} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
                <Text size="sm" weight="medium" style={{ color: theme.textSecondary, marginTop: 2 }}>•</Text>
                <Text size="sm" style={{ color: theme.text, flex: 1 }}>
                  {typeof ingredient === 'string' ? ingredient : (ingredient as any).name || 'ingredient'}
                </Text>
              </View>
            ))}
            {ingredients.length > 4 && (
              <Text size="xs" style={{ color: theme.textSecondary, fontStyle: 'italic', marginTop: spacing.xs }}>
                +{ingredients.length - 4} more
              </Text>
            )}
          </View>
        </View>
      )}

      {steps.length > 0 && (
        <View>
          <Text size="sm" weight="bold" style={{ color: theme.text, marginBottom: spacing.md }}>
            steps
          </Text>
          <View style={{ gap: spacing.md }}>
            {steps.slice(0, 3).map((step: string | { instruction?: string; step?: string }, index: number) => (
              <View key={index} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
                <View
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 12,
                    backgroundColor: theme.accentPrimary,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text size="xs" weight="bold" style={{ color: '#FFFFFF' }}>
                    {index + 1}
                  </Text>
                </View>
                <Text size="sm" style={{ color: theme.text, flex: 1, marginTop: 2 }}>
                  {typeof step === 'string' ? step : (step?.instruction || step?.step || 'step')}
                </Text>
              </View>
            ))}
            {steps.length > 3 && (
              <Text size="xs" style={{ color: theme.textSecondary, fontStyle: 'italic' }}>
                +{steps.length - 3} more steps
              </Text>
            )}
          </View>
        </View>
      )}
    </Animated.View>
  );
}

function AISlide({ setTypedOnce }: { typedOnce?: boolean; setTypedOnce: (v: boolean) => void }) {
  const { colors: theme } = useTheme();
  const insets = useSafeAreaInsets();
  const prompt = 'mango and coconut bars';
  const [showRecipeCard, setShowRecipeCard] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [remountKey, setRemountKey] = useState(0);
  // Use a more robust approach - try the hardcoded ID but fall back gracefully
  const recipeId = '727f0497-f5db-4f80-aa5b-e37848f7d81e';
  const cardFadeAnim = useRef(new Animated.Value(0)).current;

  // Reset state when slide is unmounted and remounted
  useEffect(() => {
    // Increment remountKey to force TypingText component to remount
    setRemountKey(prev => prev + 1);
    
    return () => {
      setShowRecipeCard(false);
      setShowDetails(false);
      cardFadeAnim.setValue(0);
    };
  }, [cardFadeAnim]);

  // Load recipe data
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const r: any = await getRecipeById(recipeId);
        if (mounted) {
          if (!r) {
            setError('Recipe not found');
            setRecipe(null);
          } else {
            try {
              const mapped: Recipe = {
                id: r.id,
                title: r.title || 'untitled recipe',
                tagline: r.caption || r.description || undefined,
                imageUrl: r.image_url || undefined,
                cuisine: r.style || undefined,
                authorName: 'Forked chef',
                author: 'forked',
                timeMinutes:
                  (typeof r.prep_time === 'number' ? r.prep_time : 0) +
                  (typeof r.cook_time === 'number' ? r.cook_time : 0),
                servings: typeof r.servings === 'number' ? r.servings : undefined,
                difficulty: (r.difficulty as any) || undefined,
                customTags: Array.isArray(r.custom_tags) ? r.custom_tags : [],
                ingredients: Array.isArray(r.ingredients) ? r.ingredients : [],
                steps: Array.isArray(r.steps) ? r.steps : [],
              };
              setRecipe(mapped);
              setError(null);
            } catch (e) {
              console.error('Error mapping recipe:', e);
              setError('Error loading recipe details');
            }
          }
        }
      } catch (e) {
        if (mounted) {
          console.error('Error fetching recipe:', e);
          setError('Failed to load recipe');
          setRecipe(null);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // When typing completes, show card after brief delay
  const handleTypingDone = useCallback(() => {
    setTypedOnce(true);
    // Show recipe card after typing completes with smooth delay
    // Always show the card even if recipe loading failed - it will show skeleton/error state
    setTimeout(() => {
      setShowRecipeCard(true);
      // Trigger fade-in animation
      Animated.timing(cardFadeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }).start();
    }, 500); // ~1,532ms (1,032ms typing + 500ms delay before card fade-in)
  }, [setTypedOnce, cardFadeAnim]);

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView 
        style={{ width: SCREEN_WIDTH, flex: 1 }}
        contentContainerStyle={{ 
          paddingHorizontal: spacing.xl,
          paddingTop: spacing.xl,
          paddingBottom: insets.bottom + spacing.lg,
        }}
        showsVerticalScrollIndicator={false}
        onScroll={({ nativeEvent }) => {
          const scrollPos = nativeEvent.contentOffset.y;
          // Show details when user scrolls past 200px threshold
          if (scrollPos > 200 && !showDetails) {
            setShowDetails(true);
          }
        }}
        scrollEventThrottle={16}
      >
        <View style={styles.content}>
          <Text size="xxl" weight="bold" lowercase style={[styles.title, { color: theme.accentPrimary }]}>
            generate recipes with ai
          </Text>
          <View style={[styles.typingDemo, { paddingBottom: spacing.md }]}>
            <TypingText
              key={remountKey} // Add remountKey to force remount
              text={`"${prompt}"`}
              color={theme.textSecondary}
              onDone={handleTypingDone}
            />
          </View>

          {/* Recipe Card or Error State */}
          {showRecipeCard && (
            <View style={{ alignSelf: 'center', marginTop: spacing.lg, width: 320 }}>
              {loading ? (
                <RecipeCardSkeleton />
              ) : error ? (
                <Animated.View style={{ opacity: cardFadeAnim }}>
                  <View style={[styles.errorState, { backgroundColor: theme.backgroundSecondary, borderColor: theme.border }]}>
                    <Ionicons name="alert-circle-outline" size={32} color={theme.textSecondary} />
                    <Text size="sm" style={{ color: theme.textSecondary, textAlign: 'center' }}>
                      {error}
                    </Text>
                  </View>
                </Animated.View>
              ) : recipe ? (
                <Animated.View style={{ opacity: cardFadeAnim }}>
                  <RecipeCard recipe={recipe} variant="default" index={0} onPress={() => {}} />
                </Animated.View>
              ) : null}
            </View>
          )}

          {/* Recipe Details - appears after scroll */}
          {showDetails && !loading && recipe && !error && (
            <View style={{ alignSelf: 'center', marginTop: spacing.lg, width: 320 }}>
              <RecipeDetailsCard recipe={recipe} />
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function DiscoverSlide() {
  const { colors: theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        // First, get the user by username
        const userResult = await getUserByUsername('xmevans10');
        if (!mounted) return;
        
        if (userResult.error || !userResult.data) {
          console.warn('Hardcoded user not found, showing fallback state');
          setError('Community recipes will be shown here');
          setRecipes([]);
          return;
        }

        const userData = userResult.data;
        const userId = userData.id;

        // Fetch recipes from this user (limit to 2)
        const userRecipes = await getUserRecipesService(userId, false, 2, 0);
        if (!mounted) return;

        if (userRecipes.length === 0) {
          console.warn('No recipes found for hardcoded user, showing fallback state');
          setError('Community recipes will be shown here');
          setRecipes([]);
          return;
        }

        // Map recipes to the Recipe type format
        const mapped: Recipe[] = userRecipes.map((r: any) => ({
          id: r.id,
          title: r.title || 'untitled recipe',
          tagline: r.caption || r.description || undefined,
          imageUrl: r.image_url || undefined,
          cuisine: r.style || undefined,
          authorName: userData.display_name || userData.username || 'user',
          author: userData.username || 'user',
          authorAvatarUrl: userData.avatar_url || undefined,
          timeMinutes:
            (typeof r.prep_time === 'number' ? r.prep_time : 0) +
            (typeof r.cook_time === 'number' ? r.cook_time : 0),
          servings: typeof r.servings === 'number' ? r.servings : undefined,
          difficulty: (r.difficulty as any) || undefined,
          customTags: Array.isArray(r.custom_tags) ? r.custom_tags : [],
        }));

        setRecipes(mapped);
        setError(null);
      } catch (e) {
        if (mounted) {
          console.error('Error fetching recipes:', e);
          setError('Failed to load recipes');
          setRecipes([]);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <View style={styles.slide}>
      <ScrollView 
        style={{ flex: 1 }}
        contentContainerStyle={{ 
          paddingBottom: insets.bottom + spacing.lg,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.content, { alignSelf: 'stretch' }]}>
          <Text size="xxl" weight="bold" lowercase style={[styles.title, { color: theme.accentPrimary }]}>
            discover delightful dishes
          </Text>
          <Text size="lg" weight="regular" lowercase style={[styles.subtitle, { color: theme.textSecondary }]}>
            see a quick preview from the community
          </Text>
          <View style={{ alignSelf: 'center', marginTop: spacing.lg, width: 320, gap: spacing.md }}>
            {loading ? (
              <>
                <RecipeCardSkeleton />
                <RecipeCardSkeleton />
              </>
            ) : error ? (
              <View style={[styles.errorState, { backgroundColor: theme.backgroundSecondary, borderColor: theme.border }]}>
                <Ionicons name="alert-circle-outline" size={32} color={theme.textSecondary} />
                <Text size="sm" style={{ color: theme.textSecondary, textAlign: 'center' }}>
                  {error}
                </Text>
              </View>
            ) : recipes.length > 0 ? (
              recipes.map((recipe, index) => (
                <Animated.View key={recipe.id} style={{ opacity: 1 }}>
                  <RecipeCard recipe={recipe} variant="default" index={index} onPress={() => {}} />
                </Animated.View>
              ))
            ) : (
              <View style={styles.cardDemoPlaceholder} />
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerRow: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  skipButton: { alignSelf: 'flex-end', padding: spacing.xs },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.md,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotActive: { width: 24 },
  slide: {
    width: SCREEN_WIDTH,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl,
    justifyContent: 'space-between',
  },
  hero: { alignItems: 'center', marginTop: spacing.xl },
  brandIcon: { width: 96, height: 96 },
  iconPill: {
    alignSelf: 'center',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: colors.light.backgroundSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xl,
  },
  iconPillLarge: {
    alignSelf: 'center',
    width: 172,
    height: 172,
    borderRadius: 86,
    backgroundColor: colors.light.backgroundSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xl,
  },
  content: { alignItems: 'center', gap: spacing.md },
  title: { textAlign: 'center' },
  subtitle: { textAlign: 'center', paddingHorizontal: spacing.md },
  typingDemo: {
    marginTop: spacing.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: 12,
    backgroundColor: colors.light.backgroundSecondary,
  },
  downArrowContainer: {
    marginTop: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    height: 40,
  },
  detailsCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardDemoPlaceholder: {
    marginTop: spacing.lg,
    height: 220,
    borderRadius: 16,
    backgroundColor: colors.light.backgroundSecondary,
    alignSelf: 'stretch',
  },
  ctaContainer: { marginTop: spacing.lg },
  navArrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -20,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
    zIndex: 10,
  },
  navArrowLeft: {
    left: spacing.lg,
  },
  navArrowRight: {
    right: spacing.lg,
  },
  errorState: {
    borderRadius: 12,
    borderWidth: 1,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.md,
  },
  notificationActions: {
    marginTop: spacing.lg,
    alignItems: 'center',
    gap: spacing.md,
  },
  notificationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: 25,
    minWidth: 200,
    justifyContent: 'center',
  },
  notificationStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: 20,
    minWidth: 180,
    justifyContent: 'center',
  },
  notificationNote: {
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
  },
});
