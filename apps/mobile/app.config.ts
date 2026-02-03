const APP_NAME = 'Forked';
const APP_SLUG = 'forked';

const readEnv = (key: string, fallback = '') => process.env[key] ?? fallback;

export default () => ({
  name: APP_NAME,
  slug: APP_SLUG,
  version: '1.0.0',
  orientation: 'portrait',
  scheme: 'forked',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  newArchEnabled: true,
  experiments: {
    tsconfigPaths: true,
  },
  splash: {
    image: './assets/splash-icon.png',
    resizeMode: 'contain',
    backgroundColor: '#F9F5EC',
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
          CFBundleURLSchemes: ['forked', 'com.forkedapp.app'],
        },
      ],
    },
  },
  android: {
    package: 'com.forkedapp.app',
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#F9F5EC',
    },
  },
  plugins: [
    'expo-router',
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
        project: 'react-native',
      },
    ],
  ],
  extra: {
    // Non-secrets only. Never ship provider keys or Supabase service role keys.
    EXPO_PUBLIC_SUPABASE_URL: readEnv('EXPO_PUBLIC_SUPABASE_URL'),
    EXPO_PUBLIC_SUPABASE_ANON_KEY: readEnv('EXPO_PUBLIC_SUPABASE_ANON_KEY'),
    EXPO_PUBLIC_SENTRY_DSN: readEnv('EXPO_PUBLIC_SENTRY_DSN', ''),
    EXPO_PUBLIC_POSTHOG_KEY: readEnv('EXPO_PUBLIC_POSTHOG_KEY', ''),
    EXPO_PUBLIC_POSTHOG_HOST: readEnv('EXPO_PUBLIC_POSTHOG_HOST', 'https://us.i.posthog.com'),
    EXPO_PUBLIC_IAP_PRO_MONTHLY: readEnv('EXPO_PUBLIC_IAP_PRO_MONTHLY', ''),
    eas: {
      // Keep in sync with your Expo project (update if you create a new one).
      projectId: readEnv('EXPO_PUBLIC_EAS_PROJECT_ID', 'aac3cb07-2def-4d70-b8b7-37ca140c8efb'),
    },
  },
});
