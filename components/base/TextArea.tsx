import React, { useState, useRef, useEffect } from 'react';
import {
  TextInput,
  TextInputProps,
  View,
  StyleSheet,
  Animated,
} from 'react-native';
import { Text } from './Text';
import { useTheme } from '@contexts';

export interface TextAreaProps extends Omit<TextInputProps, 'style' | 'multiline'> {
  /** TextArea label */
  label?: string;
  /** Error message to display */
  error?: string;
  /** Disabled state */
  disabled?: boolean;
  /** Maximum character count */
  maxLength?: number;
  /** Show character counter */
  showCounter?: boolean;
  /** Custom className for NativeWind */
  className?: string;
  /** Accessibility label */
  accessibilityLabel?: string;
  /** Accessibility hint */
  accessibilityHint?: string;
}

export const TextArea = ({
  label,
  error,
  disabled = false,
  maxLength,
  showCounter = true,
  className = '',
  value = '',
  placeholder,
  accessibilityLabel,
  accessibilityHint,
  ...props
}: TextAreaProps) => {
  const { colors } = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const shakeAnim = useRef(new Animated.Value(0)).current;

  const hasError = !!error;
  const characterCount = value?.length || 0;
  const showCounterDisplay = showCounter && maxLength;
  const isNearLimit = maxLength && characterCount >= maxLength * 0.9;
  const isAtLimit = maxLength && characterCount >= maxLength;

  // Shake animation when at limit
  useEffect(() => {
    if (isAtLimit) {
      Animated.sequence([
        Animated.timing(shakeAnim, {
          toValue: 10,
          duration: 50,
          useNativeDriver: true,
        }),
        Animated.timing(shakeAnim, {
          toValue: -10,
          duration: 50,
          useNativeDriver: true,
        }),
        Animated.timing(shakeAnim, {
          toValue: 10,
          duration: 50,
          useNativeDriver: true,
        }),
        Animated.timing(shakeAnim, {
          toValue: 0,
          duration: 50,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [characterCount, isAtLimit, maxLength]);


  // Determine border color with animation
  const getBorderColor = () => {
    if (hasError) return colors.error;
    if (isFocused) return colors.focusBorder;
    return colors.border;
  };

  // Determine background color
  const getBackgroundColor = () => {
    if (disabled) return colors.backgroundSecondary;
    return colors.card;
  };

  const inputStyle = [
    styles.textArea,
    {
      backgroundColor: getBackgroundColor(),
      borderColor: getBorderColor(),
      color: disabled ? colors.textTertiary : colors.text,
    },
  ];

  return (
    <View className={className}>
      {/* Label */}
      {label && (
        <Text
          size="sm"
          weight="medium"
          className="mb-2"
          style={{ color: hasError ? colors.error : colors.text }}
        >
          {label}
        </Text>
      )}

      {/* TextArea */}
      <TextInput
        {...props}
        value={value}
        placeholder={placeholder}
        placeholderTextColor={colors.textTertiary}
        editable={!disabled}
        multiline
        textAlignVertical="top"
        maxLength={maxLength}
        onFocus={(e) => {
          setIsFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setIsFocused(false);
          props.onBlur?.(e);
        }}
        style={inputStyle}
        accessibilityLabel={accessibilityLabel || label}
        accessibilityHint={accessibilityHint}
        accessibilityRole="none"
      />

      {/* Footer: Error or Character Counter */}
      <View style={styles.footer}>
        {error ? (
          <Text size="xs" style={{ color: colors.error }}>
            {error}
          </Text>
        ) : (
          <View />
        )}

        {showCounterDisplay && (
          <Animated.View style={{ transform: [{ translateX: shakeAnim }] }}>
            <Text
              size="xs"
              style={{
                color: isAtLimit ? colors.error : colors.textSecondary,
                opacity: 0.5,
              }}
            >
              {characterCount}/{maxLength}
            </Text>
          </Animated.View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  textArea: {
    borderWidth: 1.25,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    minHeight: 100,
    fontFamily: 'DMSans_400Regular',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingHorizontal: 4,
  },
});

