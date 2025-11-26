import { View, TouchableOpacity, StyleSheet, FlatList, ListRenderItemInfo } from 'react-native';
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
    const renderIngredientItem = ({ item: ingredientText, index }: ListRenderItemInfo<string>) =>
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
      );

    return (
      <FlatList
        data={ingredients}
        renderItem={renderIngredientItem}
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
