import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { recipeTokens } from '@constants/recipeTokens';
import { RecipeDifficulty, RECIPE_DIFFICULTY_LEVELS, DIFFICULTY_LABELS } from '@types';

interface DifficultyDotsProps {
  difficulty?: RecipeDifficulty;
  size?: number;
  color?: string;
  inactiveColor?: string;
}

export const DifficultyDots: React.FC<DifficultyDotsProps> = ({
  difficulty,
  size = 8,
  color,
  inactiveColor,
}) => {
  const { colors } = useTheme();
  
  const activeColor = color || recipeTokens.color.primary;
  const inactiveColorValue = inactiveColor || '#DDE3DD';

  // Map difficulty string to dot count (1-3)
  const difficultyIndex = difficulty ? RECIPE_DIFFICULTY_LEVELS.indexOf(difficulty) : -1;
  const dotsToShow = difficultyIndex >= 0 ? difficultyIndex + 1 : 0;

  return (
    <View 
      style={styles.container} 
      accessibilityLabel={difficulty ? `Difficulty: ${DIFFICULTY_LABELS[difficulty]}` : 'Difficulty not set'}
    >
      {[1, 2, 3].map((level) => (
        <View
          key={level}
          style={[
            styles.dot,
            {
              width: size,
              height: size,
              backgroundColor: level <= dotsToShow ? activeColor : inactiveColorValue,
            },
          ]}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  dot: {
    borderRadius: 2,
  },
});
