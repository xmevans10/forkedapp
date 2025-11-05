import { Image } from 'react-native';
import { useColorScheme } from 'nativewind';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'xxl';
  className?: string;
}

const sizeMap = {
  sm: 48,
  md: 64,
  lg: 96,
  xl: 128,
  xxl: 160,
};

export function Logo({ size = 'md', className = '' }: LogoProps) {
  const dimension = sizeMap[size];

  return (
    <Image
      source={require('../../assets/logo.png')}
      style={{
        width: dimension,
        height: dimension,
        resizeMode: 'contain',
      }}
      className={className}
      accessibilityLabel="forked app logo"
    />
  );
}
