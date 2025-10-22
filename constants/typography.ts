/**
 * Typography system for Forked app
 * Uses DM Sans font family with size scale
 */

export const fontFamily = {
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  semibold: 'DMSans_700Bold', // Alias for bold
  bold: 'DMSans_700Bold',
} as const;

export const fontSize = {
  xs: 12,
  sm: 14,
  base: 16,
  lg: 18,
  xl: 24,
  xxl: 32,
} as const;

export const lineHeight = {
  xs: 16,
  sm: 20,
  base: 24,
  lg: 28,
  xl: 32,
  xxl: 40,
} as const;

export type FontSize = keyof typeof fontSize;
export type FontFamily = keyof typeof fontFamily;

