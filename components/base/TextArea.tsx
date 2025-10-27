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
  /** Children to render inside the text area */
  children?: React.ReactNode;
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
  children,
  ...props
}: TextAreaProps) => {
  const { colors } = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const borderColorAnim = useRef(new Animated.Value(0)).current;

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

  const hasChildren = !!children;
  const inputStyle = [
    styles.textArea,
    {
      backgroundColor: getBackgroundColor(),
      borderColor: hasError ? colors.error : isFocused ? colors.focusBorder : colors.border,
      color: disabled ? colors.textTertiary : colors.text,
      paddingBottom: hasChildren ? 50 : 10, // Extra padding when children are present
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

      {/* TextArea Container with nested content */}
      <View style={styles.textAreaContainer}>
        <TextInput
          {...props}
          value={value}
          placeholder={placeholder}
          placeholderTextColor={colors.textTertiary}
          style={[
            inputStyle,
            { fontStyle: 'italic' },
            props.style
          ]}
          editable={!disabled}
          multiline
          textAlignVertical="top"
          maxLength={maxLength}
          onFocus={(e) => {
            setIsFocused(true);
            Animated.timing(borderColorAnim, {
              toValue: 1,
              duration: 80,
              useNativeDriver: false,
            }).start();
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            Animated.timing(borderColorAnim, {
              toValue: 0,
              duration: 80,
              useNativeDriver: false,
            }).start();
            props.onBlur?.(e);
          }}
          accessibilityLabel={accessibilityLabel || label}
          accessibilityHint={accessibilityHint}
          accessibilityRole="none"
        />
        
        {/* Nested content container */}
        {children && (
          <View style={styles.nestedContentContainer}>
            {children}
          </View>
        )}
      </View>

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
  textAreaContainer: {
    position: 'relative',
  },
  textArea: {
    borderWidth: 1.25,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 16,
    minHeight: 150,
    fontFamily: 'DMSans_400Regular',
  },
  nestedContentContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingHorizontal: 4,
  },
});

