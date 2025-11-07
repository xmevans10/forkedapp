import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { LottieCheckbox } from './LottieCheckbox';

interface RecipeIngredientsListProps {
  ingredients: string[];
  isInCookbook: boolean;
  checkedItems: Set<number>;
  onToggle: (index: number) => void;
}

export function RecipeIngredientsList({
  ingredients,
  isInCookbook,
  checkedItems,
  onToggle,
}: RecipeIngredientsListProps) {
  const { colors } = useTheme();

  if (ingredients.length > 30) {
    return (
      <FlashList
        data={ingredients}
        estimatedItemSize={52}
        renderItem={({ item: ingredientText, index }) =>
          isInCookbook ? (
            <TouchableOpacity
              style={styles.ingredientItem}
              onPress={() => onToggle(index)}
            >
              <LottieCheckbox
                checked={checkedItems.has(index)}
                onPress={() => onToggle(index)}
                size={24}
              />
              <Text
                size="base"
                style={{
                  color: checkedItems.has(index) ? colors.textSecondary : colors.text,
                  marginLeft: 12,
                  flex: 1,
                  textDecorationLine: checkedItems.has(index) ? 'line-through' : 'none',
                }}
              >
                {ingredientText}
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.ingredientItem}>
              <Text
                size="base"
                style={{
                  color: colors.text,
                  flex: 1,
                }}
              >
                • {ingredientText}
              </Text>
            </View>
          )
        }
        keyExtractor={(_, index) => index.toString()}
        showsVerticalScrollIndicator={false}
      />
    );
  }

  return (
    <View>
      {ingredients.map((ingredientText, index) =>
        isInCookbook ? (
          <TouchableOpacity
            key={index}
            style={styles.ingredientItem}
            onPress={() => onToggle(index)}
          >
            <LottieCheckbox
              checked={checkedItems.has(index)}
              onPress={() => onToggle(index)}
              size={24}
            />
            <Text
              size="base"
              style={{
                color: checkedItems.has(index) ? colors.textSecondary : colors.text,
                marginLeft: 12,
                flex: 1,
                textDecorationLine: checkedItems.has(index) ? 'line-through' : 'none',
              }}
            >
              {ingredientText}
            </Text>
          </TouchableOpacity>
        ) : (
          <View key={index} style={styles.ingredientItem}>
            <Text
              size="base"
              style={{
                color: colors.text,
                flex: 1,
              }}
            >
              • {ingredientText}
            </Text>
          </View>
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  ingredientItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: 'transparent',
  },
});

