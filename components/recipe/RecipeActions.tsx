import React, { useRef } from 'react';
import { View, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { recipeTokens } from '@constants/recipeTokens';
import { motion } from '@constants/motion';

interface RecipeActionsProps {
  onRemix?: () => void;
  onStartCooking?: () => void;
  isInCookbook: boolean;
  activeTab: 'ingredients' | 'steps' | 'comments';
  isPublished?: boolean;
}

export function RecipeActions({
  onRemix,
  onStartCooking,
  isInCookbook,
  activeTab,
  isPublished,
}: RecipeActionsProps) {
  const { colors } = useTheme();
  const startCookingScale = useRef(new Animated.Value(1)).current;
  const remixScale = useRef(new Animated.Value(1)).current;

  const handleStartCookingPressIn = () => {
    Animated.spring(startCookingScale, {
      toValue: motion.scale.buttonPress,
      useNativeDriver: true,
      ...motion.spring.press,
    }).start();
  };

  const handleStartCookingPressOut = () => {
    Animated.spring(startCookingScale, {
      toValue: 1,
      useNativeDriver: true,
      ...motion.spring.press,
    }).start();
  };

  const handleRemixPressIn = () => {
    Animated.spring(remixScale, {
      toValue: motion.scale.buttonPress,
      useNativeDriver: true,
      ...motion.spring.press,
    }).start();
  };

  const handleRemixPressOut = () => {
    Animated.spring(remixScale, {
      toValue: 1,
      useNativeDriver: true,
      ...motion.spring.press,
    }).start();
  };

  return (
    <>
      {/* Start Cooking Button (only for published recipes) */}
      {(activeTab === 'ingredients' || activeTab === 'steps') && onStartCooking && isPublished !== false && (
        <View style={styles.startCookingContainer}>
          <Animated.View style={{ transform: [{ scale: startCookingScale }] }}>
            <TouchableOpacity
              onPress={onStartCooking}
              onPressIn={handleStartCookingPressIn}
              onPressOut={handleStartCookingPressOut}
              style={[styles.startCookingButton, { backgroundColor: colors.accentPrimary }]}
              accessibilityRole="button"
              accessibilityLabel="start cooking mode"
              accessibilityHint="opens step-by-step cooking guide"
            >
              <Ionicons name="restaurant" size={20} color={colors.background} />
              <Text size="base" weight="semibold" style={{ color: colors.background, marginLeft: 8 }}>
                start cooking
              </Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      )}

      {/* Remix Button */}
      {onRemix && (
        <Animated.View style={{ transform: [{ scale: remixScale }] }}>
          <TouchableOpacity
            onPress={onRemix}
            onPressIn={handleRemixPressIn}
            onPressOut={handleRemixPressOut}
            style={[styles.remixButton, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}
          >
            <Ionicons name="git-branch-outline" size={20} color={colors.accentPrimary} />
            <Text size="base" weight="medium" style={{ color: colors.accentPrimary }}>
              fork this recipe
            </Text>
          </TouchableOpacity>
        </Animated.View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  startCookingContainer: {
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  startCookingButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: recipeTokens.radius.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  remixButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 16,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: recipeTokens.radius.md,
    borderWidth: 1,
  },
});



