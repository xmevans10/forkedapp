import React, { useRef, useState } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Animated,
  LayoutAnimation,
  UIManager,
  Platform,
} from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const DIET_OPTIONS = [
  { id: 'vegan', label: 'Vegan' },
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'keto', label: 'Keto' },
  { id: 'gluten-free', label: 'GF' },
];

const TIME_OPTIONS = [
  { id: '10', label: '10m', value: 10 },
  { id: '20', label: '20m', value: 20 },
  { id: '30', label: '30m', value: 30 },
  { id: '45', label: '45m+', value: 45 },
];

interface AdvancedOptionsProps {
  expanded: boolean;
  onToggleExpanded: () => void;
  servings: number;
  onServingsChange: (servings: number) => void;
  dietaryTags: string[];
  onDietaryTagsChange: (tags: string[]) => void;
  timeTarget?: number;
  onTimeTargetChange: (time: number | undefined) => void;
  imageEnabled: boolean;
  onImageEnabledChange: (enabled: boolean) => void;
}

export function AdvancedOptions({
  expanded,
  onToggleExpanded,
  servings,
  onServingsChange,
  dietaryTags,
  onDietaryTagsChange,
  timeTarget,
  onTimeTargetChange,
  imageEnabled,
  onImageEnabledChange,
}: AdvancedOptionsProps) {
  const { colors } = useTheme();
  const heightAnim = useRef(new Animated.Value(0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;

  const animateToggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    
    const toValue = expanded ? 0 : 1;
    Animated.parallel([
      Animated.timing(heightAnim, {
        toValue,
        duration: 200,
        useNativeDriver: false,
      }),
      Animated.timing(rotateAnim, {
        toValue,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();

    onToggleExpanded();
  };

  const toggleDietTag = (tagId: string) => {
    if (dietaryTags.includes(tagId)) {
      onDietaryTagsChange(dietaryTags.filter((t) => t !== tagId));
    } else {
      onDietaryTagsChange([...dietaryTags, tagId]);
    }
  };

  const toggleTime = (timeValue: number) => {
    onTimeTargetChange(timeTarget === timeValue ? undefined : timeValue);
  };

  const rotateInterpolate = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  return (
    <View style={styles.container}>
      {/* Header - Always visible */}
      <TouchableOpacity
        onPress={animateToggle}
        style={[styles.header, { borderColor: colors.border }]}
      >
        <Text size="sm" weight="semibold" style={{ color: colors.text }}>
          Advanced options
        </Text>
        <Animated.View
          style={{
            transform: [{ rotate: rotateInterpolate }],
          }}
        >
          <Ionicons name="chevron-down" size={18} color={colors.text} />
        </Animated.View>
      </TouchableOpacity>

      {/* Expandable Content */}
      {expanded && (
        <View style={styles.content}>
          {/* Servings Stepper */}
          <View style={styles.row}>
            <Text size="sm" weight="medium" style={{ color: colors.text, flex: 1 }}>
              Servings
            </Text>
            <View style={styles.stepper}>
              <TouchableOpacity
                onPress={() => onServingsChange(Math.max(1, servings - 1))}
                style={[styles.stepperButton, { borderColor: colors.border }]}
              >
                <Text size="sm" style={{ color: colors.text }}>−</Text>
              </TouchableOpacity>
              <Text
                size="sm"
                weight="semibold"
                style={[styles.stepperValue, { color: colors.text }]}
              >
                {servings}
              </Text>
              <TouchableOpacity
                onPress={() => onServingsChange(Math.min(8, servings + 1))}
                style={[styles.stepperButton, { borderColor: colors.border }]}
              >
                <Text size="sm" style={{ color: colors.text }}>+</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Time Target */}
          <View style={styles.row}>
            <Text size="sm" weight="medium" style={{ color: colors.text }}>
              Time
            </Text>
            <View style={styles.timeChips}>
              {TIME_OPTIONS.map((option) => (
                <TouchableOpacity
                  key={option.id}
                  onPress={() => toggleTime(option.value)}
                  style={[
                    styles.timeChip,
                    {
                      backgroundColor:
                        timeTarget === option.value
                          ? colors.accentPrimary
                          : '#F2F0EB',
                      borderColor: timeTarget === option.value ? colors.accentPrimary : colors.border,
                    },
                  ]}
                >
                  <Text
                    size="xs"
                    weight="medium"
                    style={{
                      color:
                        timeTarget === option.value
                          ? 'white'
                          : colors.text,
                    }}
                  >
                    {option.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Diet Multi-Select */}
          <View style={styles.row}>
            <Text size="sm" weight="medium" style={{ color: colors.text }}>
              Diet
            </Text>
          </View>
          <View style={styles.dietChips}>
            {DIET_OPTIONS.map((option) => (
              <TouchableOpacity
                key={option.id}
                onPress={() => toggleDietTag(option.id)}
                style={[
                  styles.dietChip,
                  {
                    backgroundColor: dietaryTags.includes(option.id)
                      ? colors.accentPrimary
                      : '#F2F0EB',
                    borderColor: dietaryTags.includes(option.id)
                      ? colors.accentPrimary
                      : colors.border,
                  },
                ]}
              >
                <Text
                  size="xs"
                  weight="medium"
                  style={{
                    color: dietaryTags.includes(option.id)
                      ? 'white'
                      : colors.text,
                  }}
                >
                  {option.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Image Toggle */}
          <View style={styles.row}>
            <Text size="sm" weight="medium" style={{ color: colors.text, flex: 1 }}>
              Generate image
            </Text>
            <TouchableOpacity
              onPress={() => onImageEnabledChange(!imageEnabled)}
              style={[
                styles.toggle,
                { backgroundColor: imageEnabled ? colors.accentPrimary : '#E0E0E0' },
              ]}
            >
              <Animated.View
                style={[
                  styles.toggleKnob,
                  {
                    transform: [
                      {
                        translateX: imageEnabled ? 18 : 2,
                      },
                    ],
                  },
                ]}
              />
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#E8E6E1',
    paddingTop: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  content: {
    marginTop: 12,
    gap: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F2F0EB',
    borderRadius: 8,
    padding: 4,
  },
  stepperButton: {
    width: 28,
    height: 28,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'white',
  },
  stepperValue: {
    width: 32,
    textAlign: 'center',
  },
  timeChips: {
    flexDirection: 'row',
    gap: 8,
  },
  timeChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  dietChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginLeft: 0,
  },
  dietChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  toggle: {
    width: 48,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  toggleKnob: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'white',
  },
});

