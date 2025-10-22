import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '@contexts';

export interface DividerProps {
  /** Vertical divider (default horizontal) */
  vertical?: boolean;
  /** Custom className for NativeWind */
  className?: string;
}

export const Divider = ({ vertical = false, className = '' }: DividerProps) => {
  const { colors } = useTheme();

  const dividerStyle = [
    vertical ? styles.vertical : styles.horizontal,
    {
      backgroundColor: colors.border,
    },
  ];

  return <View style={dividerStyle} className={className} />;
};

const styles = StyleSheet.create({
  horizontal: {
    height: 1,
    width: '100%',
  },
  vertical: {
    width: 1,
    height: '100%',
  },
});

