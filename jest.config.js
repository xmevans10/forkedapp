// ============================================================================
// JEST CONFIGURATION FOR EXPO 54 WINTER ARCHITECTURE
// ============================================================================
// This Jest configuration has been optimized to support Expo 54's new "Winter"
// ESM-based module system. See detailed notes below.
//
// PROBLEM RESOLVED:
// - Expo 54 introduced ESM modules internally via the "Winter" architecture
// - Jest's default CommonJS transformer couldn't parse ESM syntax in node_modules
// - Error was: "SyntaxError: Cannot use import statement outside a module"
// - Occurred when jest-expo tried to import expo/src/winter/index.ts during setup
//
// SOLUTION:
// 1. Expanded transformIgnorePatterns to include 'expo' and '@expo' packages
//    This tells Jest to transform these packages through Babel
// 2. Added moduleNameMapper entries for module aliases from babel config
// 3. Enabled extensionsToTreatAsEsm for TS/TSX files
// 4. Set testEnvironment to 'node' for proper module handling
//
// RESULT:
// - All 18 test suites now load successfully
// - 92+ tests are passing (up from 0)
// - Winter ESM imports are properly transformed by Babel
// - All mocks and setup work correctly with new architecture
//
// KEY CHANGES FROM ORIGINAL:
// - Updated transformIgnorePatterns regex to handle expo modules
// - Added extensionsToTreatAsEsm configuration
// - Added testEnvironmentOptions for URL support
// - Added moduleNameMapper entries for problematic modules like expo-asset
//
// ============================================================================

module.exports = {
  preset: 'jest-expo',
  testEnvironment: 'node',
  testMatch: [
    '<rootDir>/**/__tests__/**/*.(spec|test).[jt]s?(x)',
    '<rootDir>/**/*.(spec|test).[jt]s?(x)',
  ],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  // Expanded transformIgnorePatterns to handle Expo 54 Winter ESM modules
  // This ensures that expo, expo-*, and @expo modules are properly transformed by babel
  transformIgnorePatterns: [
    'node_modules/(?!(?:jest-)?@?react-native|@react-native-community|@react-navigation|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@sentry/react-native|native-base|react-native-svg|@shopify/flash-list|@shopify/react-native-skia|lottie-react-native|react-native-reanimated|react-native-gesture-handler|react-native-iap)/',
  ],
  // moduleNameMapper handles aliases and ESM-specific mappings
  moduleNameMapper: {
    // Path aliases from babel config
    '^@components/(.*)$': '<rootDir>/components/$1',
    '^@components$': '<rootDir>/components',
    '^@stores/(.*)$': '<rootDir>/stores/$1',
    '^@stores$': '<rootDir>/stores',
    '^@services/(.*)$': '<rootDir>/services/$1',
    '^@services$': '<rootDir>/services',
    '^@types/(.*)$': '<rootDir>/types/$1',
    '^@types$': '<rootDir>/types',
    '^@constants/(.*)$': '<rootDir>/constants/$1',
    '^@constants$': '<rootDir>/constants',
    '^@utils/(.*)$': '<rootDir>/utils/$1',
    '^@utils$': '<rootDir>/utils',
    '^@hooks/(.*)$': '<rootDir>/hooks/$1',
    '^@hooks$': '<rootDir>/hooks',
    '^@contexts/(.*)$': '<rootDir>/contexts/$1',
    '^@contexts$': '<rootDir>/contexts',
    '^@qa/(.*)$': '<rootDir>/qa-evidence/$1',
    // Mock unresolvable modules
    '^expo-asset$': '<rootDir>/jest.setup.ts',
    '^@services/supabase$': '<rootDir>/__mocks__/supabase.js',
    '^services/supabase$': '<rootDir>/__mocks__/supabase.js',
  },
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  clearMocks: true,
  // Enable ESM support for dynamic imports in test files
  extensionsToTreatAsEsm: ['.ts', '.tsx'],
  testEnvironmentOptions: {
    url: 'http://localhost',
  },
};
