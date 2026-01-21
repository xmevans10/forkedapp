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
jest.mock('@react-native-async-storage/async-storage', () => {
  const mock = {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
    clear: jest.fn(),
    getAllKeys: jest.fn(),
    multiGet: jest.fn(),
    multiSet: jest.fn(),
    multiRemove: jest.fn(),
  };
  return { ...mock, default: mock };
});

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

const shouldMockSupabase =
  !process.env.SUPABASE_TEST_URL || !process.env.SUPABASE_TEST_ANON_KEY;

if (!shouldMockSupabase) {
  console.log('[Jest] Using real Supabase client for integration tests');
}

// Mock services/gemini.ts to prevent API key errors
jest.mock('@services/gemini', () => ({
  generateRecipeWithGemini: jest.fn().mockResolvedValue({
    title: 'Test Recipe',
    description: 'Test Description',
    ingredients: [],
    instructions: [],
  }),
}));

// Mock expo-notifications
jest.mock('expo-notifications', () => ({
  getLastNotificationResponseAsync: jest.fn().mockResolvedValue(null),
  getNotificationChannelAsync: jest.fn().mockResolvedValue(null),
  getInitialNotificationAsync: jest.fn().mockResolvedValue(null),
  setNotificationChannelAsync: jest.fn().mockResolvedValue(null),
  setNotificationHandler: jest.fn(),
  getNotificationChannelsAsync: jest.fn().mockResolvedValue([]),
  deleteNotificationChannelAsync: jest.fn().mockResolvedValue(null),
  presentNotificationAsync: jest.fn().mockResolvedValue(null),
  scheduleNotificationAsync: jest.fn().mockResolvedValue('test-notification-id'),
  cancelAllNotificationsAsync: jest.fn().mockResolvedValue(null),
  cancelNotificationAsync: jest.fn().mockResolvedValue(null),
  dismissNotificationAsync: jest.fn().mockResolvedValue(null),
  addNotificationResponseReceivedListener: jest.fn(),
  addNotificationReceivedListener: jest.fn(),
  removeNotificationSubscription: jest.fn(),
}));

// Note: flux.ts is NOT mocked here to allow flux.test.ts to test the real implementation
// If other tests need flux mocked, they should mock it locally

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
  useLocalSearchParams: jest.fn(() => ({})),
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  },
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

// Mock react-native-safe-area-context
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: jest.fn().mockImplementation(({ children }) => children),
  SafeAreaView: jest.fn().mockImplementation(({ children }) => children),
  useSafeAreaInsets: jest.fn(() => ({ top: 0, bottom: 0, left: 0, right: 0 })),
}));

// Mock react-native-iap
jest.mock('react-native-iap', () => ({
  initConnection: jest.fn().mockResolvedValue(undefined),
  endConnection: jest.fn().mockResolvedValue(undefined),
  getSubscriptions: jest.fn().mockResolvedValue([]),
  requestSubscription: jest.fn().mockResolvedValue(undefined),
  finishTransaction: jest.fn().mockResolvedValue(undefined),
  purchaseUpdatedListener: jest.fn(() => ({ remove: jest.fn() })),
  purchaseErrorListener: jest.fn(() => ({ remove: jest.fn() })),
}));
