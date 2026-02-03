import { useMemo, useState } from 'react';
import { TouchableOpacity, StyleSheet, View } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import { RECIPE_STYLES } from '@services/recipeGeneration';

const ALLOWED_STYLE_IDS = ['professional', 'comfort', 'fine', 'street', 'fusion', 'minimalist', 'vintage'];

interface ImageStyleDropdownProps {
  selectedStyle: string;
  onStyleChange: (style: string) => void;
}

export function ImageStyleDropdown({
  selectedStyle,
  onStyleChange,
}: ImageStyleDropdownProps) {
  const { colors } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const imageStyles = useMemo(
    () =>
      RECIPE_STYLES.filter((style) => ALLOWED_STYLE_IDS.includes(style.id)).map((style) => ({
        id: style.id,
        label: style.name,
      })),
    [],
  );
  const selectedLabel = imageStyles.find(s => s.id === selectedStyle)?.label || 'Select style';

  const handleSelect = (styleId: string) => {
    onStyleChange(styleId);
    setIsOpen(false);
  };

  return (
    <View style={styles.container}>
      <Text size="sm" weight="semibold" style={{ color: colors.text, marginBottom: 12 }}>
        image style
      </Text>

      {/* Dropdown Trigger */}
      <TouchableOpacity
        onPress={() => setIsOpen(!isOpen)}
        style={[
          styles.trigger,
          {
            borderColor: colors.border,
            backgroundColor: colors.card,
          },
        ]}
      >
        <Text size="sm" style={{ color: colors.text }}>
          {selectedLabel}
        </Text>
        <Ionicons
          name={isOpen ? 'chevron-up' : 'chevron-down'}
          size={16}
          color={colors.textSecondary}
        />
      </TouchableOpacity>

      {/* Dropdown Menu */}
      {isOpen && (
        <View style={[styles.menu, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {imageStyles.map((style, index) => (
            <TouchableOpacity
              key={style.id}
              onPress={() => handleSelect(style.id)}
              style={[
                styles.menuItem,
                {
                  backgroundColor:
                    selectedStyle === style.id ? colors.accentPrimary : colors.card,
                  borderBottomColor: colors.divider,
                  borderBottomWidth: index < IMAGE_STYLES.length - 1 ? 1 : 0,
                },
              ]}
            >
              <Text
                size="sm"
                style={{
                  color: selectedStyle === style.id ? 'white' : colors.text,
                }}
              >
                {style.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 0,
  },
  trigger: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    minHeight: 40,
  },
  menu: {
    marginTop: 4,
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
  },
  menuItem: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
});
