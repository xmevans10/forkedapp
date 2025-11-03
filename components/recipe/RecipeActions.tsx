import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { recipeTokens } from '@constants/recipeTokens';

interface RecipeActionsProps {
  onRemix?: () => void;
  onStartCooking?: () => void;
  isInCookbook: boolean;
  activeTab: 'ingredients' | 'steps' | 'comments';
}

export function RecipeActions({
  onRemix,
  onStartCooking,
  isInCookbook,
  activeTab,
}: RecipeActionsProps) {
  const { colors } = useTheme();

  return (
    <>
      {/* Start Cooking Button (only in cookbook mode) */}
      {isInCookbook && (activeTab === 'ingredients' || activeTab === 'steps') && onStartCooking && (
        <View style={styles.startCookingContainer}>
          <TouchableOpacity
            onPress={onStartCooking}
            style={[styles.startCookingButton, { backgroundColor: colors.accentPrimary }]}
            accessibilityRole="button"
            accessibilityLabel="Start cooking mode"
            accessibilityHint="Opens step-by-step cooking guide"
          >
            <Ionicons name="restaurant" size={20} color={colors.background} />
            <Text size="base" weight="semibold" style={{ color: colors.background, marginLeft: 8 }}>
              Start Cooking
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Remix Button */}
      {onRemix && (
        <TouchableOpacity 
          onPress={onRemix}
          style={[styles.remixButton, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}
        >
          <Ionicons name="git-branch-outline" size={20} color={colors.accentPrimary} />
          <Text size="base" weight="medium" style={{ color: colors.accentPrimary }}>
            Remix this recipe
          </Text>
        </TouchableOpacity>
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


