import { useRef } from 'react';
import {
  TouchableOpacity,
  TouchableOpacityProps,
  ActivityIndicator,
  View,
  StyleSheet,
  Animated,
} from 'react-native';
import { Text } from './Text';
import { useTheme } from '@contexts';
import { motion } from '@constants';
import type { ComponentType } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends Omit<TouchableOpacityProps, 'style'> {
  /** Button text */
  children: string;
  /** Visual variant */
  variant?: ButtonVariant;
  /** Size variant */
  size?: ButtonSize;
  /** Loading state - shows spinner */
  loading?: boolean;
  /** Left icon component */
  leftIcon?: ComponentType<any>;
  /** Right icon component */
  rightIcon?: ComponentType<any>;
  /** Full width button */
  fullWidth?: boolean;
  /** Custom className for NativeWind */
  className?: string;
  /** Accessibility label */
  accessibilityLabel?: string;
  /** Accessibility hint */
  accessibilityHint?: string;
  /** Text weight */
  textWeight?: 'regular' | 'medium' | 'semibold' | 'bold';
  /** Custom style */
  style?: any;
}

const sizeStyles = {
  sm: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    fontSize: 'sm' as const,
    iconSize: 16,
  },
  md: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    fontSize: 'base' as const,
    iconSize: 20,
  },
  lg: {
    paddingVertical: 16,
    paddingHorizontal: 32,
    fontSize: 'lg' as const,
    iconSize: 24,
  },
};

export const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  leftIcon: LeftIcon,
  rightIcon: RightIcon,
  fullWidth = false,
  className = '',
  accessibilityLabel,
  accessibilityHint,
  textWeight = 'medium',
  style,
  onPress,
  ...props
}: ButtonProps) => {
  const { colors } = useTheme();
  const isDisabled = disabled || loading;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  // Get size configuration
  const sizeConfig = sizeStyles[size];

  // Press animation handlers
  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: motion.scale.buttonPress,
      useNativeDriver: true,
      ...motion.spring.press,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      ...motion.spring.press,
    }).start();
  };

  // Determine background color with glassmorphic effect (15% liquid glass)
  const getBackgroundColor = () => {
    if (isDisabled) return colors.border;

    switch (variant) {
      case 'primary':
        // Semi-transparent primary color (85% opacity) with subtle white overlay
        return `${colors.brandPrimaryDark}D9`; // D9 = 85% opacity in hex
      case 'secondary':
        // Semi-transparent secondary (85% opacity)
        return `${colors.backgroundSecondary}D9`;
      case 'ghost':
        // Keep transparent but add subtle tint
        return 'rgba(255, 255, 255, 0.05)';
      case 'danger':
        // Semi-transparent danger color (85% opacity)
        return `${colors.error}D9`;
      default:
        return `${colors.brandPrimaryDark}D9`;
    }
  };

  // Determine text color
  const getTextColor = () => {
    if (isDisabled) return `${colors.textTertiary}70`; // 70% opacity

    switch (variant) {
      case 'primary':
      case 'danger':
        return colors.background;
      case 'secondary':
      case 'ghost':
        return colors.text;
      default:
        return colors.background;
    }
  };

  // Determine icon color (same as text)
  const iconColor = getTextColor();

  // Determine border style with glassmorphic highlights
  const getBorderStyle = () => {
    if (isDisabled) {
      return {
        borderWidth: 1,
        borderColor: colors.border,
      };
    }

    // Add subtle border highlights for all variants (glassmorphic effect)
    switch (variant) {
      case 'primary':
      case 'danger':
        return {
          borderWidth: 1,
          borderColor: 'rgba(255, 255, 255, 0.2)', // Subtle white shimmer
        };
      case 'secondary':
      case 'ghost':
        return {
          borderWidth: 1,
          borderColor: isDisabled ? colors.border : 'rgba(255, 255, 255, 0.15)',
        };
      default:
        return {
          borderWidth: 1,
          borderColor: 'rgba(255, 255, 255, 0.2)',
        };
    }
  };

  const buttonStyle = [
    styles.base,
    {
      backgroundColor: getBackgroundColor(),
      paddingVertical: sizeConfig.paddingVertical,
      paddingHorizontal: sizeConfig.paddingHorizontal,
      minHeight: 48, // Accessibility: minimum tap target
      // opacity handled at text level for disabled state
    },
    getBorderStyle(),
    fullWidth && styles.fullWidth,
    variant === 'primary' && styles.primaryShadow,
    style,
  ];

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity
        {...props}
        onPress={isDisabled ? undefined : onPress}
        onPressIn={isDisabled ? undefined : handlePressIn}
        onPressOut={isDisabled ? undefined : handlePressOut}
        disabled={isDisabled}
        style={buttonStyle}
        activeOpacity={1}
        className={className}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || children}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled: isDisabled }}
      >
        <View style={styles.content}>
          {loading ? (
            <ActivityIndicator size="small" color={iconColor} />
          ) : (
            <>
              {LeftIcon && (
                <View style={styles.iconLeft}>
                  <LeftIcon size={sizeConfig.iconSize} color={iconColor} />
                </View>
              )}
              <Text
                size={sizeConfig.fontSize}
                weight={textWeight}
                style={{ color: getTextColor() }}
              >
                {children}
              </Text>
              {RightIcon && (
                <View style={styles.iconRight}>
                  <RightIcon size={sizeConfig.iconSize} color={iconColor} />
                </View>
              )}
            </>
          )}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullWidth: {
    width: '100%',
  },
  primaryShadow: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 4,
  },
  iconLeft: {
    marginRight: 8,
  },
  iconRight: {
    marginLeft: 8,
  },
});

