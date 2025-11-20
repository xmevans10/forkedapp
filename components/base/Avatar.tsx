import React, { useState } from 'react';
import { View, Image, StyleSheet } from 'react-native';
import { Text } from './Text';
import { useTheme } from '@contexts';

export type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

export interface AvatarProps {
  /** Avatar image URL */
  imageUrl?: string;
  /** Avatar image URI (alias for imageUrl) */
  uri?: string | null;
  /** Fallback text (usually initials) */
  fallbackText?: string;
  /** Size variant */
  size?: AvatarSize;
  /** Custom size in pixels (overrides size prop) */
  customSize?: number;
  /** Custom className for NativeWind */
  className?: string;
  /** Show border with brand color */
  showBorder?: boolean;
  /** Show shadow for depth */
  showShadow?: boolean;
}

const sizeStyles = {
  sm: { width: 32, height: 32, fontSize: 'xs' as const },
  md: { width: 48, height: 48, fontSize: 'sm' as const },
  lg: { width: 64, height: 64, fontSize: 'base' as const },
  xl: { width: 96, height: 96, fontSize: 'xl' as const },
};

export const Avatar = ({
  imageUrl,
  uri,
  fallbackText = '?',
  size = 'md',
  customSize,
  className = '',
  showBorder = false,
  showShadow = false,
}: AvatarProps) => {
  const { colors } = useTheme();
  const [imageError, setImageError] = useState(false);

  // Handle numeric size values (treat as customSize)
  const effectiveCustomSize = customSize || (typeof size === 'number' ? size : undefined);
  const effectiveSize = typeof size === 'string' ? size : 'md';

  const sizeConfig = effectiveCustomSize
    ? { width: effectiveCustomSize, height: effectiveCustomSize, fontSize: 'base' as const }
    : sizeStyles[effectiveSize];

  // Use uri as alias for imageUrl
  const avatarUri = uri || imageUrl;

  const containerStyle = [
    styles.container,
    {
      width: sizeConfig.width,
      height: sizeConfig.height,
      backgroundColor: colors.accentPrimary,
      ...(showBorder && {
        borderWidth: 2,
        borderColor: colors.brandPrimaryDark,
      }),
      ...(showShadow && {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
      }),
    },
  ];

  return (
    <View style={containerStyle} className={className}>
      {avatarUri && !imageError ? (
        <Image
          source={{ uri: avatarUri }}
          style={styles.image}
          resizeMode="cover"
          onError={() => setImageError(true)}
        />
      ) : (
        <Text
          size={sizeConfig.fontSize}
          weight="bold"
          style={{ color: colors.background }}
        >
          {fallbackText.slice(0, 2).toUpperCase()}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});

