// app/components/RecipeCardSkeleton.tsx
import React, { useEffect, useRef } from 'react';
import { View, Animated, Easing } from 'react-native';

export const RecipeCardSkeleton: React.FC = () => {
  const pulse = useRef(new Animated.Value(0.6)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.6, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View style={{ marginHorizontal: 10, marginVertical: 10, opacity: pulse }}>
      <View style={{ borderRadius: 16, overflow: 'hidden', backgroundColor: '#F5F3F0', shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3 }}>
        <View style={{ width: '100%', aspectRatio: 4/3, backgroundColor: '#E8E6E3' }} />
        <View style={{ padding: 16, gap: 12 }}>
          <View style={{ height: 22, width: '70%', backgroundColor: '#E8E6E3', borderRadius: 4 }} />
          <View style={{ height: 14, width: '50%', backgroundColor: '#E8E6E3', borderRadius: 4 }} />
          <View style={{ height: 32, width: '100%', backgroundColor: '#E8E6E3', borderRadius: 8 }} />
          <View style={{ height: 14, width: '60%', backgroundColor: '#E8E6E3', borderRadius: 4 }} />
          <View style={{ height: 1, backgroundColor: 'rgba(0,0,0,0.06)' }} />
          <View style={{ height: 32, width: '100%', backgroundColor: '#E8E6E3', borderRadius: 8 }} />
        </View>
      </View>
    </Animated.View>
  );
};
