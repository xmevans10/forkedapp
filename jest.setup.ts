// ============================================================================
// JEST SETUP FOR EXPO 54 WINTER ARCHITECTURE
// ============================================================================
// This setup file configures mocks for Expo 54's new ESM-based "Winter"
// architecture and other React Native/Expo modules that need special handling
// in a Jest test environment.
//
// CRITICAL MOCKS FOR EXPO 54 WINTER:
// The two mocks below intercept Expo 54's internal ESM modules that would
// normally cause Jest to fail during setup:
// - expo/src/winter/index.ts: Main Winter runtime
// - expo/src/winter/runtime: Winter runtime utilities
//
// By mocking these, Jest can load jest-expo preset without encountering
// "Cannot use import statement outside a module" errors.
//
// OTHER IMPORTANT MOCKS:
// - react-native-reanimated: Animation library that requires native setup
// - expo-haptics: Haptic feedback (native module)
// - expo-router: Navigation (needs mock for useRouter hook)
// - expo-font: Font loading (prevents vector-icons failures)
// - @expo/vector-icons: Icon library (complex async loading)
// - Component libraries (@shopify/flash-list, lottie, skia)
// - @react-native-async-storage/async-storage: Storage (native module)
//
// NOTE ON JSX: All mock implementations use React.createElement() instead
// of JSX syntax because jest.setup.ts is loaded as TypeScript (.ts file),
// not TypeScript-React (.tsx file). This prevents parse errors.
// ============================================================================

import '@testing-library/jest-native/extend-expect';

// Mock expo's internal winter modules that use ESM syntax
jest.mock('expo/src/winter/index.ts', () => ({
  Linking: {},
}), { virtual: true });

jest.mock('expo/src/winter/runtime', () => ({}), { virtual: true });

// Mock AsyncStorage to prevent native module errors in tests
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
  getAllKeys: jest.fn(),
  multiGet: jest.fn(),
  multiSet: jest.fn(),
  multiRemove: jest.fn(),
}));

// Silence React Native reanimated warnings in tests
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));

// Basic mock for expo-haptics to avoid native module errors
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  selectionAsync: jest.fn(),
}));

// Mock expo-font to prevent issues with vector-icons
jest.mock('expo-font', () => ({
  loadAsync: jest.fn(),
  isLoaded: jest.fn(() => true),
}));

// Mock expo-constants to provide Supabase environment variables for tests
jest.mock('expo-constants', () => ({
  default: {
    expoConfig: {
      extra: {
        SUPABASE_URL: 'https://test-supabase-url.supabase.co',
        SUPABASE_ANON_KEY: 'test-anon-key',
      },
    },
  },
}));

// Mock vector icons to prevent font loading issues in tests
jest.mock('@expo/vector-icons', () => ({
  ...jest.requireActual('@expo/vector-icons'),
  Ionicons: 'Ionicons',
  MaterialIcons: 'MaterialIcons',
  FontAwesome: 'FontAwesome',
  Feather: 'Feather',
  AntDesign: 'AntDesign',
}));

// Provide empty implementation for Expo router navigation helpers used in components
jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
}));

// Mock FlashList - use FlatList as fallback (using React.createElement instead of JSX)
jest.mock('@shopify/flash-list', () => {
  const React = require('react');
  const { FlatList } = require('react-native');
  return jest.fn().mockImplementation((props) => React.createElement(FlatList, props));
});

// Mock lottie-react-native (using React.createElement instead of JSX)
jest.mock('lottie-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  return jest.fn().mockImplementation((props) => React.createElement(View, props));
});

// Mock @shopify/react-native-skia (using React.createElement instead of JSX)
jest.mock('@shopify/react-native-skia', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    Canvas: jest.fn().mockImplementation((props) => React.createElement(View, props)),
    Group: jest.fn().mockImplementation((props) => React.createElement(View, props)),
    Circle: jest.fn().mockImplementation((props) => React.createElement(View, props)),
  };
});
