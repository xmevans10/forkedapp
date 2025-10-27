/**
 * Recipe-specific design tokens
 * Extends the base design system with recipe-specific colors, spacing, and shadows
 */

export const recipeTokens = {
  color: {
    primary: '#00640D',
    primaryDark: '#004A09',
    text: '#2F3131',
    subtext: '#6C6F70',
    surface: '#FFFFFF',
    surfaceMuted: '#F9F5EC',
    divider: '#ECEFEA',
  },
  radius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
  },
  spacing: {
    xs: 6,
    sm: 10,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 28,
  },
  shadow: {
    card: {
      shadowOpacity: 0.08,
      shadowRadius: 12,
      elevation: 2,
    },
  },
} as const;

/**
 * Map recipe tokens to existing design system colors
 * This allows us to use recipe-specific colors while maintaining design system consistency
 */
export const mapToThemeColor = {
  primary: 'accentPrimary',
  primaryDark: 'accentPrimary',
  text: 'text',
  subtext: 'textSecondary',
  surface: 'backgroundSecondary',
  surfaceMuted: 'backgroundSecondary',
  divider: 'border',
} as const;
