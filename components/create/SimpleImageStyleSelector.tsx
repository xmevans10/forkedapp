import { TouchableOpacity, StyleSheet, View } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { useMemo } from 'react';
import { RECIPE_STYLES } from '@services/recipeGeneration';

interface SimpleImageStyleSelectorProps {
  selectedStyle: string;
  onStyleChange: (style: string) => void;
}

const ALLOWED_STYLE_IDS = ['professional', 'comfort', 'fine', 'street', 'fusion', 'minimalist', 'vintage'];

export function SimpleImageStyleSelector({
  selectedStyle,
  onStyleChange,
}: SimpleImageStyleSelectorProps) {
  const { colors } = useTheme();
  const imageStyles = useMemo(
    () =>
      RECIPE_STYLES.filter((style) => ALLOWED_STYLE_IDS.includes(style.id)).map((style) => ({
        id: style.id,
        label: style.name,
      })),
    [],
  );

  return (
    <View style={styles.container}>
      <Text size="sm" weight="semibold" style={{ color: colors.text, marginBottom: 12 }}>
        image style
      </Text>

      {/* Simple Segmented Control */}
      <View style={[styles.segmentedControl, { borderColor: colors.border, backgroundColor: '#FFF' }]}>
        {imageStyles.map((style, index) => {
          const isSelected = selectedStyle === style.id;

          return (
            <View key={style.id} style={{ flex: 1 }}>
              {/* Divider */}
              {index > 0 && (
                <View
                  style={[
                    styles.divider,
                    {
                      backgroundColor: colors.border,
                    },
                  ]}
                />
              )}

              <TouchableOpacity
                onPress={() => onStyleChange(style.id)}
                style={[
                  styles.segment,
                  {
                    backgroundColor: isSelected ? colors.accentPrimary : '#FFF',
                  },
                ]}
                activeOpacity={0.8}
              >
                <Text
                  size="sm"
                  weight={isSelected ? 'semibold' : 'medium'}
                  style={{
                    color: isSelected ? 'white' : colors.text,
                  }}
                >
                  {style.label}
                </Text>
              </TouchableOpacity>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 0,
  },
  segmentedControl: {
    flexDirection: 'row',
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
    minHeight: 40,
  },
  segment: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 8,
  },
  divider: {
    position: 'absolute',
    right: 0,
    top: '15%',
    bottom: '15%',
    width: 1,
  },
});

