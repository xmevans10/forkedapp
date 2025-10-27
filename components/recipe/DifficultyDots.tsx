import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { recipeTokens } from '@constants/recipeTokens';

interface DifficultyDotsProps {
  difficulty?: 1 | 2 | 3 | 4;
  size?: number;
  color?: string;
  inactiveColor?: string;
}

export const DifficultyDots: React.FC<DifficultyDotsProps> = ({
  difficulty = 0,
  size = 8,
  color,
  inactiveColor,
}) => {
  const { colors } = useTheme();
  
  const activeColor = color || recipeTokens.color.primary;
  const inactiveColorValue = inactiveColor || '#DDE3DD';

  return (
    <View style={styles.container} accessibilityLabel={`Difficulty: ${difficulty} out of 4`}>
      {[1, 2, 3, 4].map((level) => (
        <View
          key={level}
          style={[
            styles.dot,
            {
              width: size,
              height: size,
              backgroundColor: level <= difficulty ? activeColor : inactiveColorValue,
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
