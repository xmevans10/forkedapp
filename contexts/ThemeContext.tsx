import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Appearance } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { colors, ThemeMode, ColorScheme } from '../constants/colors';

interface ThemeContextType {
  theme: ThemeMode;
  colors: ColorScheme;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  isSystemTheme: boolean;
  setSystemTheme: (useSystem: boolean) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_KEY = 'forked_theme';
const SYSTEM_THEME_KEY = 'forked_use_system_theme';

interface ThemeProviderProps {
  children: ReactNode;
}

export const ThemeProvider = ({ children }: ThemeProviderProps) => {
  const [theme, setThemeState] = useState<ThemeMode>('light');
  const [isSystemTheme, setIsSystemTheme] = useState(true);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load saved theme preference
  useEffect(() => {
    const loadTheme = async () => {
      try {
        const savedUseSystem = await SecureStore.getItemAsync(SYSTEM_THEME_KEY);
        const useSystem = savedUseSystem !== 'false';
        setIsSystemTheme(useSystem);

        if (useSystem) {
          const systemTheme = Appearance.getColorScheme();
          setThemeState(systemTheme === 'dark' ? 'dark' : 'light');
        } else {
          const savedTheme = await SecureStore.getItemAsync(THEME_KEY);
          if (savedTheme === 'dark' || savedTheme === 'light') {
            setThemeState(savedTheme);
          }
        }
      } catch (error) {
        console.error('Failed to load theme:', error);
      } finally {
        setIsLoaded(true);
      }
    };

    loadTheme();
  }, []);

  // Listen to system theme changes if using system theme
  useEffect(() => {
    if (!isSystemTheme) return;

    const subscription = Appearance.addChangeListener(({ colorScheme }) => {
      setThemeState(colorScheme === 'dark' ? 'dark' : 'light');
    });

    return () => subscription.remove();
  }, [isSystemTheme]);

  const setTheme = async (newTheme: ThemeMode) => {
    try {
      setThemeState(newTheme);
      setIsSystemTheme(false);
      await SecureStore.setItemAsync(THEME_KEY, newTheme);
      await SecureStore.setItemAsync(SYSTEM_THEME_KEY, 'false');
    } catch (error) {
      console.error('Failed to save theme:', error);
    }
  };

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
  };

  const setSystemTheme = async (useSystem: boolean) => {
    try {
      setIsSystemTheme(useSystem);
      await SecureStore.setItemAsync(SYSTEM_THEME_KEY, useSystem.toString());

      if (useSystem) {
        const systemTheme = Appearance.getColorScheme();
        setThemeState(systemTheme === 'dark' ? 'dark' : 'light');
      }
    } catch (error) {
      console.error('Failed to save system theme preference:', error);
    }
  };

  const value: ThemeContextType = {
    theme,
    colors: colors[theme],
    setTheme,
    toggleTheme,
    isSystemTheme,
    setSystemTheme,
  };

  // Don't render children until theme is loaded
  if (!isLoaded) {
    return null;
  }

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

