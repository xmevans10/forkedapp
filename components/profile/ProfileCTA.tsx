import { useRef } from 'react';
import { TouchableOpacity, ActivityIndicator, Animated, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { motion } from '@constants';

export type FollowState = 'follow' | 'following' | 'requested' | 'disabled' | 'loading';

interface ProfileCTAProps {
  /** Button variant */
  variant: 'primary' | 'secondary';
  /** Follow button state (only for primary variant) */
  followState?: FollowState;
  /** Button text */
  label: string;
  /** Icon name (from Ionicons) */
  icon?: keyof typeof Ionicons.glyphMap;
  /** Loading state */
  loading?: boolean;
  /** Disabled state */
  disabled?: boolean;
  /** Press handler */
  onPress: () => void;
  /** Accessibility label */
  accessibilityLabel?: string;
}

export function ProfileCTA({
  variant,
  followState = 'follow',
  label,
  icon,
  loading = false,
  disabled = false,
  onPress,
  accessibilityLabel,
}: ProfileCTAProps) {
  const { colors } = useTheme();
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const isDisabled = disabled || loading || followState === 'disabled';

  // Press animation
  const handlePressIn = () => {
    if (isDisabled) return;
    Animated.spring(scaleAnim, {
      toValue: 0.96, // Subtle press feedback
      useNativeDriver: true,
      ...motion.spring.press,
    }).start();
  };

  const handlePressOut = () => {
    if (isDisabled) return;
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      ...motion.spring.press,
    }).start();
  };

  // Primary button (Follow) styles
  const getPrimaryStyles = () => {
    const baseHeight = 44;
    const basePadding = { vertical: 10, horizontal: 20 };

    switch (followState) {
      case 'following':
        return {
          height: baseHeight,
          paddingVertical: basePadding.vertical,
          paddingHorizontal: basePadding.horizontal,
          backgroundColor: 'transparent',
          borderWidth: 1.5,
          borderColor: colors.brandPrimaryDark,
        };
      case 'requested':
        return {
          height: baseHeight,
          paddingVertical: basePadding.vertical,
          paddingHorizontal: basePadding.horizontal,
          backgroundColor: 'transparent',
          borderWidth: 1.5,
          borderColor: colors.border,
        };
      case 'loading':
      case 'disabled':
        return {
          height: baseHeight,
          paddingVertical: basePadding.vertical,
          paddingHorizontal: basePadding.horizontal,
          backgroundColor: `${colors.brandPrimaryDark}80`,
          borderWidth: 1,
          borderColor: colors.border,
          opacity: 0.6,
        };
      case 'follow':
      default:
        return {
          height: baseHeight,
          paddingVertical: basePadding.vertical,
          paddingHorizontal: basePadding.horizontal,
          backgroundColor: `${colors.brandPrimaryDark}CC`, // 80% opacity - toned down from 85%
          borderWidth: 1,
          borderColor: 'rgba(255, 255, 255, 0.15)', // Slightly more subtle border
        };
    }
  };

  // Secondary button (Activity) styles
  const getSecondaryStyles = () => {
    return {
      height: 40, // Increased from 36 to be closer to primary (44)
      paddingVertical: 9,
      paddingHorizontal: 18,
      backgroundColor: 'transparent',
      borderWidth: 1.5, // Increased from 1 to match primary following state
      borderColor: colors.brandPrimaryDark,
    };
  };

  const buttonStyles = variant === 'primary' ? getPrimaryStyles() : getSecondaryStyles();

  // Text color
  const getTextColor = () => {
    if (isDisabled) return `${colors.textTertiary}70`;

    if (variant === 'primary') {
      if (followState === 'following' || followState === 'requested') {
        return colors.brandPrimaryDark;
      }
      return colors.background;
    }

    return colors.brandPrimaryDark;
  };

  // Icon color (same as text)
  const iconColor = getTextColor();

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity
        onPress={isDisabled ? undefined : onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={isDisabled}
        style={[
          styles.button,
          buttonStyles,
          {
            borderRadius: 22,
            justifyContent: 'center',
            alignItems: 'center',
            flexDirection: 'row',
            gap: 8, // Increased from 6 to 8 for better icon-label spacing
          },
        ]}
        activeOpacity={1}
        accessible
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || label}
        accessibilityState={{ disabled: isDisabled }}
      >
        {loading || followState === 'loading' ? (
          <ActivityIndicator size="small" color={iconColor} />
        ) : (
          <>
            {icon && (
              <Ionicons name={icon} size={16} color={iconColor} />
            )}
            <Text
              size="xs"
              weight="semibold"
              style={{ color: iconColor }}
            >
              {label}
            </Text>
          </>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: 100,
  },
});
