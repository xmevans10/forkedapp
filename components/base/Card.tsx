import { ReactNode } from 'react';
import { View, ViewProps, StyleSheet } from 'react-native';
import { useTheme } from '@contexts';

export interface CardProps extends Omit<ViewProps, 'style'> {
  /** Card content */
  children: ReactNode;
  /** Show shadow */
  shadow?: boolean;
  /** Show border */
  border?: boolean;
  /** Custom className for NativeWind */
  className?: string;
  /** Custom style */
  style?: any;
}

export const Card = ({
  children,
  shadow = true,
  border = false,
  className = '',
  style,
  ...props
}: CardProps) => {
  const { colors } = useTheme();

  const cardStyle = [
    styles.card,
    {
      backgroundColor: colors.card,
      borderColor: colors.border,
      borderWidth: border ? 1 : 0,
    },
    shadow && {
      shadowColor: colors.cardShadow,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 1,
      shadowRadius: 8,
      elevation: 4,
    },
    style,
  ];

  return (
    <View {...props} style={cardStyle} className={className}>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 8,
    padding: 16,
  },
});

