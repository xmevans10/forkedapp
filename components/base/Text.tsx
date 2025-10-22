import React from 'react';
import { Text as RNText, TextProps as RNTextProps } from 'react-native';
import { fontFamily, fontSize, lineHeight, FontSize, FontFamily } from '../../constants/typography';

export interface TextProps extends RNTextProps {
  /** Text size variant */
  size?: FontSize;
  /** Font weight variant */
  weight?: FontFamily;
  /** Force lowercase (brand style) */
  lowercase?: boolean;
  /** Text color (Tailwind class or custom) */
  color?: string;
  /** Additional className for NativeWind */
  className?: string;
  children: React.ReactNode;
}

export const Text = ({
  size = 'base',
  weight = 'regular',
  lowercase = false,
  color = 'text-text-light',
  className = '',
  style,
  children,
  ...props
}: TextProps) => {
  // Safety guard: ensure lineHeight is always >= fontSize * 1.25 to prevent glyph clipping
  const safeLineHeight = Math.max(lineHeight[size], fontSize[size] * 1.25);
  
  const textStyle = [
    {
      fontFamily: fontFamily[weight],
      fontSize: fontSize[size],
      lineHeight: safeLineHeight,
    },
    style,
  ];

  const content = lowercase && typeof children === 'string' 
    ? children.toLowerCase() 
    : children;

  return (
    <RNText 
      {...props} 
      className={`${color} ${className}`}
      style={textStyle}
    >
      {content}
    </RNText>
  );
};

