import { useEffect } from 'react';
import { Image, StyleSheet, View, type ViewStyle } from 'react-native';

import { radius, useTheme } from '@/ui/theme';

type Variant = 'thumb' | 'hero';

type Props = {
  uri: string | null | undefined;
  variant?: Variant;
  style?: ViewStyle;
};

export function RecipeImage({ uri, variant = 'thumb', style }: Props) {
  const theme = useTheme();

  useEffect(() => {
    if (!uri) return;
    Image.prefetch(uri).catch(() => {});
  }, [uri]);

  return (
    <View
      style={[
        styles.base,
        variant === 'thumb' ? styles.thumb : styles.hero,
        { backgroundColor: theme.surfaceAlt },
        style,
      ]}
    >
      {uri ? (
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
  },
  thumb: {
    width: 72,
    height: 72,
    borderRadius: radius.md,
  },
  hero: {
    width: '100%',
    height: 220,
    borderRadius: radius.lg,
  },
});
