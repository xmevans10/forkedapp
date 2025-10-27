import '@testing-library/jest-native/extend-expect';

// Silence React Native reanimated warnings in tests
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));

// Basic mock for expo-haptics to avoid native module errors
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  selectionAsync: jest.fn(),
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

// Mock FlashList - use FlatList as fallback
jest.mock('@shopify/flash-list', () => {
  const { FlatList } = require('react-native');
  return jest.fn().mockImplementation((props) => <FlatList {...props} />);
});

// Mock lottie-react-native
jest.mock('lottie-react-native', () => {
  const { View } = require('react-native');
  return jest.fn().mockImplementation((props) => <View {...props} />);
});

// Mock @shopify/react-native-skia
jest.mock('@shopify/react-native-skia', () => {
  const { View } = require('react-native');
  return {
    Canvas: jest.fn().mockImplementation((props) => <View {...props} />),
    Group: jest.fn().mockImplementation((props) => <View {...props} />),
    Circle: jest.fn().mockImplementation((props) => <View {...props} />),
  };
});
