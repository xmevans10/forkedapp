import { TouchableOpacity, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@contexts';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';

interface CheckboxProps {
  checked: boolean;
  onToggle: () => void;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
}

export function Checkbox({ checked, onToggle, size = 'md', disabled = false }: CheckboxProps) {
  const { colors } = useTheme();

  const sizeMap = {
    sm: 20,
    md: 24,
    lg: 28,
  };

  const iconSizeMap = {
    sm: 14,
    md: 18,
    lg: 22,
  };

  const boxSize = sizeMap[size];
  const iconSize = iconSizeMap[size];

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: withSpring(checked ? 1 : 0.8) }],
      opacity: withSpring(checked ? 1 : 0),
    };
  });

  return (
    <TouchableOpacity
      onPress={onToggle}
      disabled={disabled}
      activeOpacity={0.7}
      style={[
        styles.container,
        {
          width: boxSize,
          height: boxSize,
          borderRadius: boxSize * 0.25,
          backgroundColor: checked ? colors.accentPrimary : colors.background,
          borderColor: checked ? colors.accentPrimary : colors.border,
          opacity: disabled ? 0.5 : 1,
        },
      ]}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
    >
      <Animated.View style={animatedStyle}>
        <Ionicons name="checkmark" size={iconSize} color={colors.background} />
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});







