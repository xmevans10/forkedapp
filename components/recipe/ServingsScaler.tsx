import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { recipeTokens } from '@constants/recipeTokens';
import { formatServingsMultiplier } from '@utils/formatting';
import * as Haptics from 'expo-haptics';

interface ServingsScalerProps {
  initialServings?: number;
  onServingsChange: (servings: number, multiplier: number) => void;
  disabled?: boolean;
}

const SERVING_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export const ServingsScaler: React.FC<ServingsScalerProps> = ({
  initialServings = 4,
  onServingsChange,
  disabled = false,
}) => {
  const { colors } = useTheme();
  const [selectedServings, setSelectedServings] = useState(initialServings);

  const handleServingsChange = (servings: number) => {
    if (disabled) return;
    
    setSelectedServings(servings);
    const multiplier = servings / initialServings;
    onServingsChange(servings, multiplier);
    
    // Haptic feedback
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  return (
    <View style={styles.container}>
      <Text size="sm" weight="medium" style={{ color: colors.textSecondary, marginBottom: 8 }}>
        Servings
      </Text>
      <View style={styles.optionsContainer}>
        {SERVING_OPTIONS.map((servings) => {
          const isSelected = selectedServings === servings;
          const multiplier = servings / initialServings;
          const multiplierText = formatServingsMultiplier(multiplier);
          
          return (
            <TouchableOpacity
              key={servings}
              style={[
                styles.option,
                {
                  backgroundColor: isSelected 
                    ? recipeTokens.color.primary 
                    : recipeTokens.color.surfaceMuted,
                  borderColor: isSelected 
                    ? recipeTokens.color.primary 
                    : recipeTokens.color.divider,
                },
              ]}
              onPress={() => handleServingsChange(servings)}
              disabled={disabled}
              activeOpacity={0.7}
            >
              <Text 
                size="sm" 
                weight="medium"
                style={{
                  color: isSelected 
                    ? recipeTokens.color.surface 
                    : recipeTokens.color.text,
                }}
              >
                {servings}
              </Text>
              {multiplier !== 1 && (
                <Text 
                  size="xs" 
                  style={{
                    color: isSelected 
                      ? recipeTokens.color.surface 
                      : recipeTokens.color.subtext,
                    marginTop: 2,
                  }}
                >
                  {multiplierText}
                </Text>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: recipeTokens.spacing.md,
  },
  optionsContainer: {
    flexDirection: 'row',
    gap: recipeTokens.spacing.xs,
  },
  option: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: recipeTokens.spacing.sm,
    paddingHorizontal: recipeTokens.spacing.md,
    borderRadius: recipeTokens.radius.sm,
    borderWidth: 1,
    minHeight: 44,
    justifyContent: 'center',
  },
});
