import { useEffect, useRef } from 'react';
import { View, Animated, Easing } from 'react-native';
import { useTheme } from '@contexts';

interface RecipeSkeletonLoaderProps {
  isVisible: boolean;
  progress: number;
}

export const RecipeSkeletonLoader = ({ isVisible, progress }: RecipeSkeletonLoaderProps) => {
  const { colors } = useTheme();
  const shimmerAnimation = useRef(new Animated.Value(0)).current;
  const pulseAnimation = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Shimmer effect
    const shimmer = Animated.loop(
      Animated.timing(shimmerAnimation, {
        toValue: 1,
        duration: 1500,
        easing: Easing.easeInOut,
        useNativeDriver: true,
      })
    );

    // Pulse animation for cooking elements
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnimation, {
          toValue: 1.1,
          duration: 800,
          easing: Easing.easeInOut,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnimation, {
          toValue: 1,
          duration: 800,
          easing: Easing.easeInOut,
          useNativeDriver: true,
        }),
      ])
    );

    shimmer.start();
    pulse.start();

    return () => {
      shimmer.stop();
      pulse.stop();
    };
  }, []);

  const shimmerTranslateX = shimmerAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: [-200, 200],
  });

  const SkeletonBox = ({ width, height, style = {} }: { width: string | number; height: number; style?: any }) => (
    <View style={{
      width,
      height,
      backgroundColor: colors.backgroundSecondary,
      borderRadius: 8,
      overflow: 'hidden',
      ...style,
    }}>
      <Animated.View style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: colors.accentPrimary + '20',
        transform: [{ translateX: shimmerTranslateX }],
      }} />
    </View>
  );

  if (!isVisible) return null;

  return (
    <View style={{
      flex: 1,
      backgroundColor: colors.background,
      padding: 20,
    }}>
      {/* Header skeleton */}
      <View style={{ marginBottom: 24 }}>
        <SkeletonBox width="60%" height={24} style={{ marginBottom: 8 }} />
        <SkeletonBox width="40%" height={16} />
      </View>

      {/* Recipe card skeleton */}
      <View style={{
        backgroundColor: colors.backgroundSecondary,
        borderRadius: 16,
        padding: 20,
        marginBottom: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 4,
      }}>
        {/* Image placeholder */}
        <SkeletonBox width="100%" height={200} style={{ marginBottom: 16, borderRadius: 12 }} />
        
        {/* Title skeleton */}
        <SkeletonBox width="80%" height={20} style={{ marginBottom: 12 }} />
        
        {/* Description skeleton */}
        <SkeletonBox width="100%" height={16} style={{ marginBottom: 8 }} />
        <SkeletonBox width="70%" height={16} style={{ marginBottom: 16 }} />
        
        {/* Tags skeleton */}
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
          <SkeletonBox width={60} height={24} style={{ borderRadius: 12 }} />
          <SkeletonBox width={80} height={24} style={{ borderRadius: 12 }} />
          <SkeletonBox width={50} height={24} style={{ borderRadius: 12 }} />
        </View>
        
        {/* Cooking info skeleton */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 }}>
          <View style={{ alignItems: 'center' }}>
            <SkeletonBox width={40} height={40} style={{ borderRadius: 20, marginBottom: 4 }} />
            <SkeletonBox width={30} height={12} />
          </View>
          <View style={{ alignItems: 'center' }}>
            <SkeletonBox width={40} height={40} style={{ borderRadius: 20, marginBottom: 4 }} />
            <SkeletonBox width={30} height={12} />
          </View>
          <View style={{ alignItems: 'center' }}>
            <SkeletonBox width={40} height={40} style={{ borderRadius: 20, marginBottom: 4 }} />
            <SkeletonBox width={30} height={12} />
          </View>
        </View>
      </View>

      {/* Ingredients skeleton */}
      <View style={{ marginBottom: 20 }}>
        <SkeletonBox width="40%" height={18} style={{ marginBottom: 12 }} />
        {[1, 2, 3, 4].map((_, index) => (
          <View key={index} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
            <SkeletonBox width={16} height={16} style={{ borderRadius: 8, marginRight: 12 }} />
            <SkeletonBox width={`${60 + Math.random() * 30}%`} height={14} />
          </View>
        ))}
      </View>

      {/* Instructions skeleton */}
      <View>
        <SkeletonBox width="50%" height={18} style={{ marginBottom: 12 }} />
        {[1, 2, 3].map((_, index) => (
          <View key={index} style={{ marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 }}>
              <SkeletonBox width={24} height={24} style={{ borderRadius: 12, marginRight: 12, marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <SkeletonBox width="100%" height={14} style={{ marginBottom: 4 }} />
                <SkeletonBox width="85%" height={14} style={{ marginBottom: 4 }} />
                <SkeletonBox width="70%" height={14} />
              </View>
            </View>
          </View>
        ))}
      </View>

      {/* Cooking animation elements */}
      <Animated.View style={{
        position: 'absolute',
        top: 100,
        right: 20,
        transform: [{ scale: pulseAnimation }],
      }}>
        <View style={{
          width: 30,
          height: 30,
          backgroundColor: colors.accentPrimary + '30',
          borderRadius: 15,
          justifyContent: 'center',
          alignItems: 'center',
        }}>
          <View style={{
            width: 20,
            height: 20,
            backgroundColor: colors.accentPrimary,
            borderRadius: 10,
          }} />
        </View>
      </Animated.View>

      <Animated.View style={{
        position: 'absolute',
        bottom: 200,
        left: 20,
        transform: [{ scale: pulseAnimation }],
      }}>
        <View style={{
          width: 25,
          height: 25,
          backgroundColor: colors.accentPrimary + '30',
          borderRadius: 12.5,
          justifyContent: 'center',
          alignItems: 'center',
        }}>
          <View style={{
            width: 15,
            height: 15,
            backgroundColor: colors.accentPrimary,
            borderRadius: 7.5,
          }} />
        </View>
      </Animated.View>

      {/* Progress indicator */}
      <View style={{
        position: 'absolute',
        bottom: 40,
        left: 20,
        right: 20,
        backgroundColor: colors.backgroundSecondary,
        borderRadius: 8,
        padding: 16,
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
          <View style={{
            width: 20,
            height: 20,
            backgroundColor: colors.accentPrimary,
            borderRadius: 10,
            marginRight: 8,
          }} />
          <SkeletonBox width="60%" height={16} />
        </View>
        <View style={{
          height: 4,
          backgroundColor: colors.backgroundSecondary,
          borderRadius: 2,
          overflow: 'hidden',
        }}>
          <View style={{
            height: '100%',
            width: `${progress}%`,
            backgroundColor: colors.accentPrimary,
            borderRadius: 2,
          }} />
        </View>
      </View>
    </View>
  );
};
