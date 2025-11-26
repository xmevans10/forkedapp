import { useState } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, EmptyState } from '@components/base';
import { useTheme } from '@contexts';
import { safeArray, formatIngredientDisplay } from '@utils/index';

type TabType = 'ingredients' | 'steps' | 'comments' | 'reviews';

interface RecipeDetailTabsProps {
  recipe: any;
  onOpenComments: () => void;
  onOpenReviews: () => void;
  onLoadComments: () => void;
}

export function RecipeDetailTabs({
  recipe,
  onOpenComments,
  onOpenReviews,
  onLoadComments,
}: RecipeDetailTabsProps) {
  const { colors } = useTheme();
  const [activeTab, setActiveTab] = useState<TabType>('ingredients');

  const handleTabPress = (tab: TabType) => {
    if (tab === 'comments') {
      onLoadComments();
      onOpenComments();
    } else if (tab === 'reviews') {
      onOpenReviews();
    } else {
      setActiveTab(tab);
    }
  };

  // Ensure activeTab is always defined for rendering
  const currentActiveTab = activeTab || 'ingredients';

  return (
    <>
      {/* Tab Navigation */}
      <View style={styles.tabs}>
        {['ingredients', 'steps', 'comments', 'reviews'].map((tab) => (
          <TouchableOpacity
            key={tab}
            style={styles.tab}
            onPress={() => handleTabPress(tab as TabType)}
            activeOpacity={0.7}
          >
            <View style={[
              { flex: 1, alignItems: 'center' },
              currentActiveTab === tab && { borderBottomColor: colors.accentPrimary, borderBottomWidth: 2, marginHorizontal: 4 }
            ]}>
              <Text size="base" weight={currentActiveTab === tab ? 'bold' : 'regular'} style={{ color: currentActiveTab === tab ? colors.text : colors.textSecondary }}>
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>

      {/* Tab Content */}
      <View style={styles.tabContent}>
        {currentActiveTab === 'ingredients' && (
          <View>
            {safeArray(recipe.ingredients).map((ingredient: any, idx: number) => (
              <View key={idx} style={styles.ingredientItem}>
                <Ionicons name="ellipse" size={8} color={colors.textSecondary} style={{ marginTop: 8 }} />
                <Text size="base" style={{ color: colors.text, marginLeft: 12, flex: 1 }}>
                  {formatIngredientDisplay(ingredient)}
                </Text>
              </View>
            ))}
          </View>
        )}

        {currentActiveTab === 'steps' && (
          <View>
            {safeArray(recipe.steps).map((step: any, idx: number) => (
              <View key={idx} style={styles.stepItem}>
                <Ionicons name="ellipse" size={8} color={colors.textSecondary} style={{ marginTop: 8 }} />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text size="sm" weight="medium" style={{ color: colors.textSecondary, marginBottom: 4 }}>
                    Step {idx + 1}
                  </Text>
                  <Text size="base" style={{ color: colors.text }}>
                    {typeof step === 'string' ? step : step?.instruction || 'Step'}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {currentActiveTab === 'reviews' && (
          <View style={styles.emptyState}>
            <EmptyState
              icon="star-outline"
              title="no reviews yet"
              description="be the first to share your experience cooking this recipe!"
            />
          </View>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#E5E4E2' },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabContent: { paddingTop: 16 },
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24 },
  ingredientItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingLeft: 8 },
  stepItem: { flexDirection: 'row', paddingVertical: 16, paddingLeft: 8 },
});
