import React from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './Text';
import { useTheme } from '@contexts';

export interface ChipProps {
  /** Chip label */
  label: string;
  /** Selected state */
  selected?: boolean;
  /** Dismissible (shows X button) */
  dismissible?: boolean;
  /** On press handler */
  onPress?: () => void;
  /** On dismiss handler */
  onDismiss?: () => void;
  /** Custom className for NativeWind */
  className?: string;
}

export const Chip = ({
  label,
  selected = false,
  dismissible = false,
  onPress,
  onDismiss,
  className = '',
}: ChipProps) => {
  const { colors } = useTheme();

  const chipStyle = [
    styles.chip,
    {
      backgroundColor: selected ? colors.accentPrimary : colors.backgroundSecondary,
      borderColor: selected ? colors.accentPrimary : colors.border,
    },
  ];

  const textColor = selected ? colors.background : colors.text;

  return (
    <TouchableOpacity
      style={chipStyle}
      onPress={onPress}
      activeOpacity={0.7}
      disabled={!onPress && !dismissible}
      className={className}
    >
      <Text size="sm" weight="medium" style={{ color: textColor }}>
        {label}
      </Text>

      {dismissible && (
        <TouchableOpacity
          onPress={onDismiss}
          style={styles.dismissButton}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="close" size={16} color={textColor} />
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  dismissButton: {
    marginLeft: 6,
  },
});

