import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { LottieCheckbox } from './LottieCheckbox';

interface RecipeStepsListProps {
  steps: string[];
  isInCookbook: boolean;
  checkedItems: Set<number>;
  onToggle: (index: number) => void;
}

export function RecipeStepsList({
  steps,
  isInCookbook,
  checkedItems,
  onToggle,
}: RecipeStepsListProps) {
  const { colors } = useTheme();

  return (
    <View>
      {steps.map((stepText, index) =>
        isInCookbook ? (
          <TouchableOpacity
            key={index}
            style={[styles.stepItem, { borderBottomColor: colors.border }]}
            onPress={() => onToggle(index)}
          >
            <View style={styles.stepNumber}>
              <LottieCheckbox
                checked={checkedItems.has(index)}
                onPress={() => onToggle(index)}
                size={24}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                size="sm"
                weight="medium"
                style={{ color: colors.textSecondary, marginBottom: 4 }}
              >
                Step {index + 1}
              </Text>
              <Text
                size="base"
                style={{
                  color: checkedItems.has(index) ? colors.textSecondary : colors.text,
                  textDecorationLine: checkedItems.has(index) ? 'line-through' : 'none',
                }}
              >
                {stepText}
              </Text>
            </View>
          </TouchableOpacity>
        ) : (
          <View key={index} style={[styles.stepItem, { borderBottomColor: colors.border }]}>
            <View style={{ flex: 1 }}>
              <Text
                size="sm"
                weight="medium"
                style={{ color: colors.textSecondary, marginBottom: 4 }}
              >
                Step {index + 1}
              </Text>
              <Text
                size="base"
                style={{ color: colors.text }}
              >
                {stepText}
              </Text>
            </View>
          </View>
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stepItem: {
    flexDirection: 'row',
    paddingVertical: 16,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
  },
  stepNumber: {
    width: 32,
    alignItems: 'center',
    marginRight: 12,
  },
});




