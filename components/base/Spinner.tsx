import React from 'react';
import { ActivityIndicator, View, StyleSheet } from 'react-native';
import { Text } from './Text';
import { useTheme } from '@contexts';

export type SpinnerSize = 'small' | 'large';

export interface SpinnerProps {
  /** Spinner size */
  size?: SpinnerSize;
  /** Optional label below spinner */
  label?: string;
  /** Center in parent */
  center?: boolean;
  /** Custom className for NativeWind */
  className?: string;
}

export const Spinner = ({
  size = 'large',
  label,
  center = false,
  className = '',
}: SpinnerProps) => {
  const { colors } = useTheme();

  const content = (
    <View style={[styles.container, center && styles.centered]} className={className}>
      <ActivityIndicator size={size} color={colors.accentPrimary} />
      {label && (
        <Text size="sm" className="mt-3" style={{ color: colors.textSecondary }}>
          {label}
        </Text>
      )}
    </View>
  );

  return content;
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centered: {
    flex: 1,
  },
});

