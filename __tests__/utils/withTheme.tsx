import React from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

/**
 * Mock theme context value used in test wrappers
 */
export const mockThemeColors = {
  background: '#FFFFFF',
  backgroundSecondary: '#F5F5F5',
  text: '#000000',
  textSecondary: '#666666',
  textTertiary: '#999999',
  accentPrimary: '#007AFF',
  accentSecondary: '#E0E0E0',
  brandPrimaryDark: '#0066CC',
  brandPrimaryLight: '#3399FF',
  border: '#E0E0E0',
  error: '#FF3B30',
  success: '#34C759',
  warning: '#FF9500',
};

interface WithThemeProps {
  children: React.ReactNode;
  customColors?: Record<string, string>;
}

/**
 * Wrapper component that provides theme context and SafeArea for testing
 * Usage: <WithTheme><YourComponent /></WithTheme>
 */
export function WithTheme({ children, customColors }: WithThemeProps) {
  const colors = { ...mockThemeColors, ...customColors };

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        {children}
      </View>
    </SafeAreaProvider>
  );
}

/**
 * HOC to wrap a component with theme provider
 */
export function withTheme<P extends object>(
  Component: React.ComponentType<P>,
  customColors?: Record<string, string>
) {
  return (props: P) => (
    <WithTheme customColors={customColors}>
      <Component {...props} />
    </WithTheme>
  );
}

export default WithTheme;




