/**
 * Color system for Forked app
 * Supports light and dark themes
 */

export const colors = {
  light: {
    background: '#F9F5EC',
    backgroundSecondary: '#FFFFFF',
    text: '#333333',
    textSecondary: '#666666',
    textTertiary: '#999999',
    accentPrimary: '#004D0A',
    accentSecondary: '#008F13',
    brandPrimaryLight: '#008F13',
    brandPrimaryDark: '#004D0A',
    focusBorder: '#004A09',
    border: '#CFCFCF',
    borderLight: '#F0F0F0',
    divider: '#EAEAEA',
    error: '#D97979',
    success: '#004D0A',
    warning: '#E8B563',
    info: '#7AB8D8',
    overlay: 'rgba(0, 0, 0, 0.3)',
    card: '#FFFFFF',
    cardBackground: '#F9F5EC',
    cardShadow: 'rgba(0, 0, 0, 0.08)',
    white: '#FFFFFF',
    black: '#000000',
  },
  dark: {
    background: '#1A1A1A',
    backgroundSecondary: '#242424',
    text: '#F9F8F6',
    textSecondary: '#CCCCCC',
    textTertiary: '#999999',
    accentPrimary: '#004D0A',
    accentSecondary: '#008F13',
    brandPrimaryLight: '#008F13',
    brandPrimaryDark: '#004D0A',
    focusBorder: '#004A09',
    border: '#2A2A2A',
    borderLight: '#333333',
    divider: '#2A2A2A',
    error: '#D97979',
    success: '#004D0A',
    warning: '#E8B563',
    info: '#7AB8D8',
    overlay: 'rgba(0, 0, 0, 0.5)',
    card: '#242424',
    cardBackground: '#1F1F1F',
    cardShadow: 'rgba(0, 0, 0, 0.3)',
    white: '#FFFFFF',
    black: '#000000',
  },
} as const;

export type ThemeMode = 'light' | 'dark';
export type ColorScheme = typeof colors.light | typeof colors.dark;

