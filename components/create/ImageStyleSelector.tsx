import { TouchableOpacity, StyleSheet, View, Animated } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import { useMemo, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { RECIPE_STYLES } from '@services/recipeGeneration';

interface ImageStyleSelectorProps {
  selectedStyle: string;
  onStyleChange: (style: string) => void;
}

const ALLOWED_STYLE_IDS = ['professional', 'comfort', 'fine', 'street', 'fusion', 'minimalist', 'vintage'];

const FALLBACK_TINTS: Record<string, string> = {
  professional: '#1B5E20',
  comfort: '#A67C52',
  fine: '#C0A5F5',
  street: '#F5A524',
  fusion: '#5C6BC0',
  minimalist: '#8AA0A8',
  vintage: '#D9A441',
};

export function ImageStyleSelector({ selectedStyle, onStyleChange }: ImageStyleSelectorProps) {
  const { colors } = useTheme();
  const [showProInfo, setShowProInfo] = useState(false);
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const imageStyles = useMemo(
    () =>
      RECIPE_STYLES.filter((style) => ALLOWED_STYLE_IDS.includes(style.id)).map((style) => ({
        id: style.id,
        label: style.name,
        colorTint: FALLBACK_TINTS[style.id] ?? colors.accentPrimary,
      })),
    [colors.accentPrimary],
  );

  const handleStyleChange = (styleId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    
    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 0.98,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();

    onStyleChange(styleId);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text size="sm" weight="semibold" style={{ color: colors.text }}>
          image style
        </Text>
      </View>

      {/* Segmented Control */}
      <View
        style={[
          styles.segmentedControl,
          {
            backgroundColor: '#FFF',
            borderColor: colors.border,
          },
        ]}
      >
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

              <Animated.View
                style={[
                  styles.segment,
                  isSelected && [
                    {
                      backgroundColor: `${style.colorTint}15`, // 15% opacity tint
                    },
                  ],
                  isSelected && { transform: [{ scale: scaleAnim }] },
                ]}
              >
                <TouchableOpacity
                  onPress={() => handleStyleChange(style.id)}
                  style={styles.segmentTouch}
                  activeOpacity={0.7}
                >
                  <View style={styles.segmentContent}>
                    <Text
                      size="sm"
                      weight={isSelected ? 'semibold' : 'medium'}
                      style={{
                        color: isSelected ? style.colorTint : colors.textSecondary,
                      }}
                    >
                      {style.label}
                    </Text>

                    {/* Color dot */}
                    <View
                      style={[
                        styles.colorDot,
                        {
                          backgroundColor: style.colorTint,
                          opacity: isSelected ? 1 : 0.3,
                        },
                      ]}
                    />
                  </View>

                  {/* Pro info affordance */}
                  {style.id === 'professional' && (
                    <TouchableOpacity
                      onPress={() => setShowProInfo(!showProInfo)}
                      style={styles.infoButton}
                    >
                      <Ionicons name="information-circle-outline" size={14} color={colors.textSecondary} />
                    </TouchableOpacity>
                  )}
                </TouchableOpacity>
              </Animated.View>
            </View>
          );
        })}
      </View>

      {/* Pro Info Sheet */}
      {showProInfo && (
        <View style={[styles.infoSheet, { backgroundColor: colors.card }]}>
          <View style={styles.infoContent}>
            <Text size="sm" weight="semibold" style={{ color: colors.text, marginBottom: 8 }}>
              Pro Styling
            </Text>
            <Text size="xs" style={{ color: colors.textSecondary, lineHeight: 18 }}>
              Professional food photography style with enhanced lighting and composition. Available with Pro plan.
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 8,
  },
  header: {
    marginBottom: 12,
  },
  segmentedControl: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    minHeight: 44,
  },
  segment: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  segmentTouch: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 10,
  },
  segmentContent: {
    alignItems: 'center',
    gap: 6,
  },
  colorDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  divider: {
    position: 'absolute',
    right: 0,
    top: '10%',
    bottom: '10%',
    width: 1,
  },
  infoButton: {
    position: 'absolute',
    right: 8,
    top: 8,
  },
  infoSheet: {
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
  },
  infoContent: {
    gap: 4,
  },
});





