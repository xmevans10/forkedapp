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
