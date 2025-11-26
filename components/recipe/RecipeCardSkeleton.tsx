import React, { useEffect } from 'react';
import { View, Pressable, type DimensionValue } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useTheme } from '@contexts';
import { recipeTokens } from '@constants/recipeTokens';

export interface RecipeCardSkeletonProps {
  variant?: 'default' | 'grid' | 'compact' | 'trending';
}

export const RecipeCardSkeleton: React.FC<RecipeCardSkeletonProps> = ({
  variant = 'default',
}) => {
  const { colors } = useTheme();

  // Animation for shimmer effect
  const shimmerOffset = useSharedValue(-1);

  useEffect(() => {
    shimmerOffset.value = withRepeat(
      withTiming(1, {
        duration: 1500,
        easing: Easing.linear,
      }),
      -1, // Infinite repeat
      false // Don't reverse
    );
  }, []);

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shimmerOffset.value * 300 }],
  }));

  // Calculate aspect ratio (mirroring RecipeCard)
  const heroAspect = React.useMemo(() => {
    switch (variant) {
      case 'grid':
        return 1 / 1; // 1:1
      case 'compact':
        return 3 / 2; // 3:2
      case 'trending':
        return 4 / 3; // 4:3 - slightly wider than square for trending
      default:
        return 1 / 1; // 1:1 - Instagram-style square
    }
  }, [variant]);

  // Skeleton color palette using theme colors
  const skeletonColors = {
    surface: colors.backgroundSecondary,
    surfaceMuted: colors.background,
    shimmer: 'rgba(255, 255, 255, 0.8)',
    textPlaceholder: colors.textTertiary,
  };

  const getCardStyles = () => {
    const baseStyles = {
      backgroundColor: skeletonColors.surface,
      borderRadius: recipeTokens.radius.lg,
      ...recipeTokens.shadow.card,
      overflow: 'hidden' as const,
    };

    if (variant === 'trending') {
      return {
        ...baseStyles,
        width: 280,
      };
    }

    return baseStyles;
  };

  const CardOuter: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <Animated.View
      style={getCardStyles()}
      accessibilityRole="none"
    >
      {children}
      {/* Shimmer overlay */}
      <Animated.View
        style={[
          {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            overflow: 'hidden',
          },
          shimmerStyle,
        ]}
      >
        <LinearGradient
          colors={[
            'transparent',
            skeletonColors.shimmer,
            'transparent',
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{
            flex: 1,
            width: '100%',
            height: '100%',
          }}
        />
      </Animated.View>
    </Animated.View>
  );

  const ContentPadding: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <View style={{
      padding: variant === 'trending' ? 8 : recipeTokens.spacing.md,
      gap: variant === 'trending' ? 4 : recipeTokens.spacing.sm,
      backgroundColor: skeletonColors.surface,
      // Add fixed height for trending variant
      ...(variant === 'trending' && { height: 100 })
    }}>
      {children}
    </View>
  );

  // Placeholder components matching RecipeCard structure
  const HeroImagePlaceholder = () => (
    <View style={{
      width: '100%',
      aspectRatio: heroAspect,
      backgroundColor: skeletonColors.surfaceMuted,
    }} />
  );

  const BadgePlaceholder = ({ width = 60, height = 24 }: { width?: number; height?: number }) => (
    <View style={{
      width,
      height,
      backgroundColor: skeletonColors.textPlaceholder,
      borderRadius: 12,
      opacity: 0.3,
    }} />
  );

  const TextPlaceholder = ({ width = '100%', height = 16, lines = 1 }: { width?: DimensionValue; height?: number; lines?: number }) => (
    <View style={{ gap: 4 }}>
      {Array.from({ length: lines }).map((_, i) => (
        <View
          key={i}
          style={{
            width,
            height,
            backgroundColor: skeletonColors.textPlaceholder,
            borderRadius: 4,
            opacity: 0.3,
          }}
        />
      ))}
    </View>
  );

  const IconPlaceholder = ({ size = 24 }: { size?: number }) => (
    <View style={{
      width: size,
      height: size,
      backgroundColor: skeletonColors.textPlaceholder,
      borderRadius: size / 2,
      opacity: 0.3,
    }} />
  );

  return (
    <Pressable
      accessibilityRole="none"
      style={variant === 'trending' ? {} : { marginHorizontal: recipeTokens.spacing.md, marginVertical: recipeTokens.spacing.md }}
    >
      <CardOuter>
        {/* HERO IMAGE */}
        <View style={{ width: '100%', position: 'relative' }}>
          <HeroImagePlaceholder />

          {/* Top badges (mirroring CuisineBadge and ForkBadge positioning) */}
          <View style={{ position: 'absolute', top: 8, right: 8, gap: 4 }}>
            <BadgePlaceholder width={50} height={20} />
            <BadgePlaceholder width={45} height={20} />
          </View>

          {/* Glassmorphic Profile Overlay - only show for non-trending variants */}
          {variant !== 'trending' && (
            <View style={{
              position: 'absolute',
              top: 12,
              left: 12,
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 14,
              paddingVertical: 6,
              backgroundColor: 'rgba(255, 255, 255, 0.65)',
              borderRadius: 20,
            }}>
              <View style={{
                width: 20,
                height: 20,
                backgroundColor: skeletonColors.textPlaceholder,
                borderRadius: 10,
                marginRight: 8,
                opacity: 0.3,
              }} />
              <TextPlaceholder width={80} height={14} />
            </View>
          )}
        </View>

        {/* CONTENT */}
        <ContentPadding>
          {variant === 'trending' ? (
            // Simplified content for trending variant
            <View style={{ flex: 1, justifyContent: 'space-between' }}>
              <TextPlaceholder width="90%" height={18} lines={2} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 }}>
                {/* Time and servings placeholders */}
                <IconPlaceholder size={16} />
                <TextPlaceholder width={30} height={14} />
                <IconPlaceholder size={16} />
                <TextPlaceholder width={25} height={14} />
              </View>
            </View>
          ) : (
            // Full content for other variants
            <>
              <View style={{ gap: 4 }}>
                <TextPlaceholder width="85%" height={20} lines={2} />
                <TextPlaceholder width="70%" height={14} lines={1} />
              </View>

              {/* Recipe Details and Actions Row */}
              <View style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'flex-start',
                flexWrap: 'wrap',
                width: '100%',
                gap: 24,
              }}>
                {/* Left side: Recipe details */}
                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'nowrap', gap: 16, flexShrink: 0 }}>
                  {/* Time */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <IconPlaceholder size={20} />
                    <TextPlaceholder width={25} height={14} />
                  </View>

                  {/* Servings */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <IconPlaceholder size={20} />
                    <TextPlaceholder width={20} height={14} />
                  </View>

                  {/* Social proof placeholder */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <IconPlaceholder size={20} />
                    <TextPlaceholder width={15} height={14} />
                  </View>
                </View>

                {/* Right side: Action buttons */}
                <View style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 16,
                  flexShrink: 0,
                }}>
                  <IconPlaceholder size={24} />
                  <IconPlaceholder size={24} />
                  <IconPlaceholder size={24} />
                  <IconPlaceholder size={24} />
                </View>
              </View>

              {/* Custom tags row */}
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 8 }}>
                <BadgePlaceholder width={60} height={20} />
                <BadgePlaceholder width={45} height={20} />
                <BadgePlaceholder width={35} height={20} />
              </View>

              {/* Forked from placeholder */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
                <IconPlaceholder size={16} />
                <TextPlaceholder width="60%" height={14} />
              </View>

              {/* Fork count placeholder */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <IconPlaceholder size={16} />
                <TextPlaceholder width="40%" height={14} />
              </View>
            </>
          )}
        </ContentPadding>
      </CardOuter>
    </Pressable>
  );
};
