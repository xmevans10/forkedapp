import { useEffect, useRef } from 'react';
import { StyleSheet, Animated } from 'react-native';
import { Button } from '@components/base';

interface ContinueButtonProps {
  onPress: () => void;
  style?: any;
}

export function ContinueButton({ onPress, style }: ContinueButtonProps) {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    // Elegant fade + slide-up animation
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideAnim]);

  return (
    <Animated.View
      style={[
        styles.container,
        style,
        {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <Button
        variant="primary"
        size="md"
        onPress={onPress}
        accessibilityLabel="Continue to next slide"
        accessibilityHint="Tap to proceed to the next onboarding screen"
      >
        continue
      </Button>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
});

