import { ScrollView, TouchableOpacity, StyleSheet, View } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';

interface ImageStyleSelectorProps {
  selectedStyle: string;
  onStyleChange: (style: string) => void;
}

const IMAGE_STYLES = [
  { id: 'professional', label: '📷 Pro' },
  { id: 'cartoon', label: '🎨 Cartoon' },
  { id: 'disposable-camera', label: '📸 Disposable' },
  { id: 'sketchbook', label: '✏️ Sketch' },
  { id: 'polaroid', label: '📷 Polaroid' },
  { id: 'watercolor', label: '🎭 Watercolor' },
  { id: 'vintage', label: '📼 Vintage' },
  { id: 'minimalist', label: '⚪ Minimal' },
];

export function ImageStyleSelector({ selectedStyle, onStyleChange }: ImageStyleSelectorProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.container}>
      <Text size="sm" weight="semibold" style={{ color: colors.textSecondary, marginBottom: 8 }}>
        image style
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        style={styles.scrollView}
      >
        {IMAGE_STYLES.map((style) => (
          <TouchableOpacity
            key={style.id}
            onPress={() => onStyleChange(style.id)}
            style={[
              styles.styleChip,
              {
                backgroundColor: selectedStyle === style.id ? colors.accentPrimary : '#F2F0EB',
                borderColor: selectedStyle === style.id ? colors.accentPrimary : colors.border,
              },
            ]}
            activeOpacity={0.7}
          >
            <Text
              size="xs"
              weight="medium"
              style={{
                color: selectedStyle === style.id ? 'white' : colors.text,
              }}
            >
              {style.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 12,
  },
  scrollView: {
    marginHorizontal: -12, // Negative margin to extend past container edges
  },
  scrollContent: {
    paddingHorizontal: 12,
    gap: 8,
  },
  styleChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 32,
  },
});




