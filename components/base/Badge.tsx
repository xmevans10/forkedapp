import React from 'react';
import { View, Text as RNText } from 'react-native';

export interface BadgeProps {
  count: number;
  max?: number;
  color?: string;
  backgroundColor?: string;
  size?: 'sm' | 'md' | 'lg';
  style?: any;
}

export const Badge: React.FC<BadgeProps> = ({
  count,
  max = 99,
  color = '#FFFFFF',
  backgroundColor = '#004D0A',
  size = 'sm',
  style,
}) => {
  if (count <= 0) return null;

  const displayCount = count > max ? `${max}+` : count.toString();

  const sizeStyles = {
    sm: {
      minWidth: 18,
      height: 18,
      borderRadius: 9,
      paddingHorizontal: 6,
    },
    md: {
      minWidth: 20,
      height: 20,
      borderRadius: 10,
      paddingHorizontal: 8,
    },
    lg: {
      minWidth: 24,
      height: 24,
      borderRadius: 12,
      paddingHorizontal: 10,
    },
  };

  const textSizes = {
    sm: 10,
    md: 11,
    lg: 12,
  };

  return (
    <View
      style={[
        {
          position: 'absolute',
          top: -4,
          right: -4,
          backgroundColor,
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1,
        },
        sizeStyles[size],
        style,
      ]}
    >
      <RNText
        style={{
          color,
          fontSize: textSizes[size],
          fontWeight: '600',
          lineHeight: textSizes[size],
        }}
        numberOfLines={1}
      >
        {displayCount}
      </RNText>
    </View>
  );
};