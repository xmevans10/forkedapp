import { useState, useRef, useCallback } from 'react';
import {
  View,
  FlatList,
  Dimensions,
  StyleSheet,
  SafeAreaView,
  ViewToken,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '@stores';
import { useTheme } from '@contexts';
import { OnboardingSlide } from './OnboardingSlide';
import { OnboardingProgressDots } from './OnboardingProgressDots';
import { CreateSlide } from './CreateSlide';
import { DiscoverSlide } from './DiscoverSlide';
import { ForkSlide } from './ForkSlide';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const SLIDES = [
  {
    id: 'welcome',
    title: 'welcome to forked',
    description: 'create amazing recipes with ai-powered generation',
    iconName: 'restaurant' as const,
    isLogoSlide: true,
  },
  {
    id: 'create',
    title: 'create your first recipe',
    description: 'watch how easy it is to generate recipes with ai',
  },
  {
    id: 'discover',
    title: 'discover & explore',
    description: 'browse personalized recipes in your feed',
    iconName: 'compass' as const,
  },
  {
    id: 'remix',
    title: 'remix any recipe to make it your own',
    description: 'put your spin on recipes and share with the community',
    iconName: 'git-branch' as const,
  },
  {
    id: 'get-started',
    title: 'ready to cook?',
    description: 'start creating your first recipe',
    iconName: 'checkmark-circle' as const,
    isLastSlide: true,
  },
];

interface OnboardingScreenProps {
  initialSlideIndex?: number;
}

export function OnboardingScreen({ initialSlideIndex = 0 }: OnboardingScreenProps = {}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const flatListRef = useRef<FlatList>(null);

  const { isAuthenticated, completeOnboarding } = useAuthStore();

  const clampedInitialIndex = Math.min(
    Math.max(Number.isFinite(initialSlideIndex) ? Math.trunc(initialSlideIndex) : 0, 0),
    SLIDES.length - 1
  );

  const [currentIndex, setCurrentIndex] = useState(clampedInitialIndex);

  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (viewableItems[0]) {
        setCurrentIndex(viewableItems[0].index || 0);
      }
    },
    []
  );

  const viewabilityConfig = {
    itemVisiblePercentThreshold: 50,
  };

  const handleCompleteOnboarding = async () => {
    try {
      await completeOnboarding();
      // Navigate based on auth status
      if (isAuthenticated) {
        router.replace('/(tabs)');
      } else {
        router.replace('/auth');
      }
    } catch (error) {
      console.error('Failed to complete onboarding:', error);
      // Still navigate even if completion fails
      if (isAuthenticated) {
        router.replace('/(tabs)');
      } else {
        router.replace('/auth');
      }
    }
  };

  const handleNextSlide = () => {
    const nextIndex = currentIndex + 1;
    if (nextIndex < SLIDES.length) {
      flatListRef.current?.scrollToIndex({
        index: nextIndex,
        animated: true,
      });
    }
  };

  const renderItem = ({ item, index }: { item: typeof SLIDES[0]; index: number }) => {
    if (item.id === 'create') {
      return (
        <CreateSlide
          key={`create-slide-${currentIndex}`} // Force remount when slide becomes active
          isVisible={index === currentIndex}
          onNext={handleNextSlide}
        />
      );
    }

    if (item.id === 'discover') {
      return (
        <DiscoverSlide
          key={`discover-slide-${currentIndex}`} // Force remount when slide becomes active
          isVisible={index === currentIndex}
          onNext={handleNextSlide}
        />
      );
    }

    if (item.id === 'remix') {
      return (
        <ForkSlide
          key={`remix-slide-${currentIndex}`} // Force remount when slide becomes active
          isVisible={index === currentIndex}
          onNext={handleNextSlide}
        />
      );
    }

    if (item.id === 'welcome') {
      return (
        <OnboardingSlide
          key={`welcome-slide-${currentIndex}`} // Force remount when slide becomes active
          title={item.title}
          description={item.description}
          iconName={item.iconName}
          isLastSlide={item.isLastSlide}
          isLogoSlide={item.isLogoSlide}
          onComplete={handleCompleteOnboarding}
          onNext={handleNextSlide}
          isVisible={index === currentIndex}
        />
      );
    }

    return (
      <OnboardingSlide
        key={item.id}
        title={item.title}
        description={item.description}
        iconName={item.iconName}
        isLastSlide={item.isLastSlide}
        isLogoSlide={item.isLogoSlide}
        onComplete={handleCompleteOnboarding}
        onNext={item.isLastSlide ? undefined : handleNextSlide}
        isVisible={index === currentIndex}
      />
    );
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <View style={styles.content}>
        <FlatList
          ref={flatListRef}
          data={SLIDES}
          renderItem={renderItem}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
          keyExtractor={(item) => item.id}
          getItemLayout={(_, index) => ({
            length: SCREEN_WIDTH,
            offset: SCREEN_WIDTH * index,
            index,
          })}
          initialScrollIndex={clampedInitialIndex}
        />

        <View style={[styles.dotsContainer, { bottom: insets.bottom + 20 }]}>
          <OnboardingProgressDots
            totalSlides={SLIDES.length}
            currentIndex={currentIndex}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  dotsContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
});
