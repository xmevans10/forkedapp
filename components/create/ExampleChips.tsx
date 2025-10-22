import React, { useEffect, useRef } from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { motion } from '@constants';

interface ExampleChipsProps {
  onSelectExample: (example: string) => void;
  visible: boolean;
}

const EXAMPLE_PROMPTS = [
  'Vegan curry',
  'Spicy tofu tacos',
  'Comfort pasta',
  'Ramen bowl',
  'Midnight snack sandwich',
];

const Chip: React.FC<{ prompt: string; onPress: () => void; colors: any }> = ({ prompt, onPress, colors }) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: motion.scale.chipPress,
      useNativeDriver: true,
      ...motion.spring.bounce,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      ...motion.spring.bounce,
    }).start();
  };

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[
          styles.chip,
          {
            backgroundColor: colors.backgroundSecondary,
            borderColor: '#E2E2E0',
          },
        ]}
        activeOpacity={1}
        accessibilityRole="button"
        accessibilityLabel={`Example recipe: ${prompt}`}
        accessibilityHint="Fills your input with this idea"
      >
        <Text size="sm" style={{ color: colors.textSecondary }}>
          {prompt}
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
};

export const ExampleChips: React.FC<ExampleChipsProps> = ({ onSelectExample, visible }) => {
  const { colors } = useTheme();
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: visible ? 1 : 0,
      duration: motion.duration.normal,
      useNativeDriver: true,
    }).start();
  }, [visible, fadeAnim]);

  if (!visible) return null;

  return (
    <Animated.View style={{ opacity: fadeAnim }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.container}
        decelerationRate="fast"
      >
        {EXAMPLE_PROMPTS.map((prompt, index) => (
          <Chip
            key={index}
            prompt={prompt}
            onPress={() => onSelectExample(prompt)}
            colors={colors}
          />
        ))}
      </ScrollView>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 8,
    paddingVertical: 4,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
  },
});

