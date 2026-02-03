import { useColorScheme } from 'react-native';

export type Theme = {
  background: string;
  backgroundSecondary: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  brandPrimary: string;
  brandPrimaryLight: string;
  onBrandPrimary: string;
  border: string;
  borderLight: string;
  surface: string;
  surfaceAlt: string;
  error: string;
};

export const palette: { light: Theme; dark: Theme } = {
  light: {
    background: '#F9F5EC',
    backgroundSecondary: '#FFFFFF',
    text: '#333333',
    textSecondary: '#666666',
    textTertiary: '#999999',
    brandPrimary: '#004D0A',
    brandPrimaryLight: '#008F13',
    onBrandPrimary: '#FFFFFF',
    border: '#CFCFCF',
    borderLight: '#F0F0F0',
    surface: '#FFFFFF',
    surfaceAlt: '#F3EFE3',
    error: '#D97979',
  },
  dark: {
    background: '#1A1A1A',
    backgroundSecondary: '#242424',
    text: '#F9F8F6',
    textSecondary: '#CCCCCC',
    textTertiary: '#999999',
    brandPrimary: '#004D0A',
    brandPrimaryLight: '#008F13',
    onBrandPrimary: '#FFFFFF',
    border: '#2A2A2A',
    borderLight: '#333333',
    surface: '#242424',
    surfaceAlt: '#1F1F1F',
    error: '#D97979',
  },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radius = {
  sm: 10,
  md: 12,
  lg: 16,
} as const;

export const typography = {
  title: { fontSize: 24 as const, fontWeight: '800' as const },
  h2: { fontSize: 18 as const, fontWeight: '800' as const },
  body: { fontSize: 16 as const, fontWeight: '400' as const },
  bodyStrong: { fontSize: 16 as const, fontWeight: '700' as const },
  caption: { fontSize: 12 as const, fontWeight: '600' as const },
} as const;

export function useTheme(): Theme {
  const scheme = useColorScheme();
  if (scheme === 'dark') return palette.dark;
  return palette.light;
}
