const NAME = 'forked';
const SLUG = 'forked';

const readEnv = (key: string, fallback = '') => process.env[key] ?? fallback;

export default () => ({
  name: NAME,
  slug: SLUG,
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  scheme: 'forked',
  newArchEnabled: true,
  experiments: {
    tsconfigPaths: true,
  },
  splash: {
    image: './assets/splash-icon.png',
    resizeMode: 'contain',
    backgroundColor: '#F9F8F6',
  },
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.forkedapp.app',
    usesAppleSignIn: true,
    buildNumber: readEnv('EXPO_PUBLIC_IOS_BUILD_NUMBER', '1'),
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      CFBundleURLTypes: [
        {
          CFBundleURLName: 'App URL',
          CFBundleURLSchemes: ['forked', 'com.forkedapp.app', 'exp+forked'],
        },
      ],
    },
    notification: {
      icon: './assets/notification-icon.png',
      color: '#F9F8F6',
    },
  },
  android: {
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#F9F8F6',
    },
    package: 'com.forkedapp.app',
    edgeToEdgeEnabled: true,
    predictiveBackGestureEnabled: false,
    intentFilters: [
      {
        action: 'VIEW',
        data: [
          {
            scheme: 'forked',
          },
          {
            scheme: 'com.forkedapp.app',
          },
          {
            scheme: 'exp+forked',
          },
        ],
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
    notification: {
      icon: './assets/notification-icon.png',
      color: '#F9F8F6',
      defaultChannel: 'default',
    },
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins: [
    'expo-router',
    'expo-notifications',
    [
      'expo-build-properties',
      {
        android: {
          minSdkVersion: 26,
        },
        ios: {
          deploymentTarget: '15.1',
        },
      },
    ],
    [
      '@sentry/react-native/expo',
      {
        organization: 'forked-app',
        project: 'forked-app',
      },
    ],
  ],
  extra: {
    // Provider keys are now managed via Edge Functions (supabase/functions/ai-generate-*)
    // Never ship provider keys to the client
    SUPABASE_URL: readEnv('EXPO_PUBLIC_SUPABASE_URL'),
    SUPABASE_ANON_KEY: readEnv('EXPO_PUBLIC_SUPABASE_ANON_KEY'),
    // OAuth Configuration
    APPLE_SERVICES_ID: readEnv('EXPO_PUBLIC_APPLE_SERVICES_ID', 'com.forkedapp.app.auth'),
    // Sentry Configuration
    SENTRY_DSN: readEnv('EXPO_PUBLIC_SENTRY_DSN', ''),
    // EAS Configuration
    eas: {
      projectId: 'aac3cb07-2def-4d70-b8b7-37ca140c8efb',
    },
  },
});
