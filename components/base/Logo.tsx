import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

interface LogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl' | 'header';
  className?: string;
}

const sizeMap = {
  xs: 32,
  sm: 48,
  md: 64,
  lg: 96,
  xl: 128,
  xxl: 160,
  header: 100, // Specifically for headers
};

export function Logo({ size = 'md', className = '' }: LogoProps) {
  const dimension = sizeMap[size];

  // The logo is a horizontal wordmark (approx 2:1 or 3:1 ratio based on forked-logo.png)
  // To ensure it's visible in the header without being too tall, we use contain 
  // and explicit height if it's the header size.
  const isHeader = size === 'header';

  return (
    <View
      style={isHeader ? styles.headerWrapper : undefined}
      className={className}
    >
      <Image
        source={require('../../assets/logo.png')}
        style={{
          width: isHeader ? 120 : dimension,
          height: isHeader ? 40 : dimension,
        }}
        contentFit="contain"
        accessibilityLabel="forked app logo"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  headerWrapper: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  }
});
