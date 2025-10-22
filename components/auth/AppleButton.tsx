import React from 'react';
import { TouchableOpacity, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@components/base';
import { useTheme } from '@contexts';

interface AppleButtonProps {
  onPress: () => void;
  disabled?: boolean;
}

export const AppleButton: React.FC<AppleButtonProps> = ({ onPress, disabled = false }) => {
  const { colors } = useTheme();

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.button,
        {
          backgroundColor: colors.backgroundSecondary,
          borderColor: colors.border,
          opacity: disabled ? 0.7 : 1,
        },
      ]}
      activeOpacity={0.8}
    >
      <View style={styles.content}>
        <Ionicons name="logo-apple" size={20} color={colors.text} />
        <Text weight="semibold" style={[styles.text, { color: colors.text }]}>
          Continue with Apple
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1,
    width: '100%',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontSize: 16,
    marginLeft: 12,
  },
});

