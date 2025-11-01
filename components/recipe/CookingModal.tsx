import React, { useState } from 'react';
import { View, Modal, TouchableOpacity, ScrollView, StyleSheet, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { recipeTokens } from '@constants/recipeTokens';

interface CookingModalProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  ingredients: any[];
  steps: any[];
}

export const CookingModal: React.FC<CookingModalProps> = ({
  visible,
  onClose,
  title,
  ingredients,
  steps,
}) => {
  const { colors } = useTheme();
  const [checkedIngredients, setCheckedIngredients] = useState<Set<number>>(new Set());
  const [checkedSteps, setCheckedSteps] = useState<Set<number>>(new Set());
  const [activeTab, setActiveTab] = useState<'ingredients' | 'steps'>('ingredients');

  const handleClose = () => {
    setCheckedIngredients(new Set());
    setCheckedSteps(new Set());
    setActiveTab('ingredients');
    onClose();
  };

  const formatIngredientDisplay = (ingredient: any): string => {
    if (typeof ingredient === 'string') return ingredient;
    if (ingredient.amount && ingredient.name) {
      return `${ingredient.amount}${ingredient.unit ? ` ${ingredient.unit}` : ''} ${ingredient.name}`;
    }
    return ingredient.name || '';
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text size="lg" weight="semibold" style={{ color: colors.text, flex: 1, textAlign: 'center' }}>
            {title}
          </Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Tabs */}
        <View style={[styles.tabs, { borderBottomColor: colors.border }]}>
          <TouchableOpacity
            style={[
              styles.tab,
              activeTab === 'ingredients' && { borderBottomColor: colors.accentPrimary, borderBottomWidth: 2 }
            ]}
            onPress={() => setActiveTab('ingredients')}
            activeOpacity={0.7}
          >
            <Text
              size="base"
              weight={activeTab === 'ingredients' ? 'bold' : 'regular'}
              style={{ color: activeTab === 'ingredients' ? colors.text : colors.textSecondary }}
            >
              Ingredients ({ingredients.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tab,
              activeTab === 'steps' && { borderBottomColor: colors.accentPrimary, borderBottomWidth: 2 }
            ]}
            onPress={() => setActiveTab('steps')}
            activeOpacity={0.7}
          >
            <Text
              size="base"
              weight={activeTab === 'steps' ? 'bold' : 'regular'}
              style={{ color: activeTab === 'steps' ? colors.text : colors.textSecondary }}
            >
              Steps ({steps.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Content */}
        <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
          {activeTab === 'ingredients' && (
            <View>
              {ingredients.map((ingredient, idx) => (
                <TouchableOpacity
                  key={idx}
                  style={styles.item}
                  onPress={() => {
                    const newChecked = new Set(checkedIngredients);
                    newChecked.has(idx) ? newChecked.delete(idx) : newChecked.add(idx);
                    setCheckedIngredients(newChecked);
                  }}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={checkedIngredients.has(idx) ? 'checkbox' : 'square-outline'}
                    size={24}
                    color={checkedIngredients.has(idx) ? colors.accentPrimary : colors.textSecondary}
                  />
                  <Text
                    size="base"
                    style={{
                      color: checkedIngredients.has(idx) ? colors.textSecondary : colors.text,
                      marginLeft: 12,
                      flex: 1,
                      textDecorationLine: checkedIngredients.has(idx) ? 'line-through' : 'none',
                    }}
                  >
                    {formatIngredientDisplay(ingredient)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {activeTab === 'steps' && (
            <View>
              {steps.map((step, idx) => (
                <TouchableOpacity
                  key={idx}
                  style={styles.item}
                  onPress={() => {
                    const newChecked = new Set(checkedSteps);
                    newChecked.has(idx) ? newChecked.delete(idx) : newChecked.add(idx);
                    setCheckedSteps(newChecked);
                  }}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={checkedSteps.has(idx) ? 'checkbox' : 'square-outline'}
                    size={24}
                    color={checkedSteps.has(idx) ? colors.accentPrimary : colors.textSecondary}
                  />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text size="sm" weight="medium" style={{ color: colors.textSecondary, marginBottom: 4 }}>
                      Step {idx + 1}
                    </Text>
                    <Text
                      size="base"
                      style={{
                        color: checkedSteps.has(idx) ? colors.textSecondary : colors.text,
                        textDecorationLine: checkedSteps.has(idx) ? 'line-through' : 'none',
                      }}
                    >
                      {typeof step === 'string' ? step : step?.instruction || 'Step'}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: recipeTokens.spacing.lg,
    borderBottomWidth: 1,
  },
  closeButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    paddingVertical: recipeTokens.spacing.md,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: recipeTokens.spacing.lg,
  },
});
