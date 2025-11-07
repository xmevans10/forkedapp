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
    bundleIdentifier: 'com.forked.app',
    usesAppleSignIn: true,
    infoPlist: {
      CFBundleURLTypes: [
        {
          CFBundleURLName: 'App URL',
          CFBundleURLSchemes: ['forked', 'com.forked.app'],
        },
        {
          CFBundleURLName: 'Google OAuth',
          CFBundleURLSchemes: [
            'com.googleusercontent.apps.27382360457-dqm25taegut2h60omri18tb07us1uh1n',
            'com.googleusercontent.apps.27382360457-moqnqob0e3ovjdu92ffulefl6f3q7m3k'
          ],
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
    package: 'com.forked.app',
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
            scheme: 'com.forked.app',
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
      '@stripe/stripe-react-native',
      {
        merchantIdentifier: 'merchant.com.forked.app',
      },
    ],
  ],
  extra: {
    GEMINI_API_KEY: readEnv('GEMINI_API_KEY'),
    BFL_API_KEY: readEnv('BFL_API_KEY'),
    SUPABASE_URL: readEnv('EXPO_PUBLIC_SUPABASE_URL'),
    SUPABASE_ANON_KEY: readEnv('EXPO_PUBLIC_SUPABASE_ANON_KEY'),
    GEMINI_TEXT_MODEL: readEnv('EXPO_PUBLIC_GEMINI_TEXT_MODEL', 'gemini-2.0-flash-lite'),
    GEMINI_TEXT_FALLBACK_1: readEnv('EXPO_PUBLIC_GEMINI_TEXT_FALLBACK_1', 'gemini-2.5-flash-lite'),
    GEMINI_TEXT_FALLBACK_2: readEnv('EXPO_PUBLIC_GEMINI_TEXT_FALLBACK_2', 'gemini-2.0-flash'),
    GEMINI_IMAGE_MODEL: readEnv('EXPO_PUBLIC_GEMINI_IMAGE_MODEL', 'gemini-2.5-flash-image-preview'),
    GEMINI_IMAGE_FALLBACK: readEnv('EXPO_PUBLIC_GEMINI_IMAGE_FALLBACK', 'gemini-2.0-flash-exp-image-generation'),
    // OAuth Configuration
    GOOGLE_IOS_CLIENT_ID: readEnv('EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID'),
    GOOGLE_ANDROID_CLIENT_ID: readEnv('EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID'),
    GOOGLE_WEB_CLIENT_ID: readEnv('EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID'),
    APPLE_SERVICES_ID: readEnv('EXPO_PUBLIC_APPLE_SERVICES_ID', 'com.forked.app.auth'),
    // Superwall Configuration
    superwall: {
      publicApiKey: readEnv('EXPO_PUBLIC_SUPERWALL_API_KEY', ''),
    },
    // Stripe Configuration
    stripe: {
      publishableKey: readEnv('EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY', ''),
    },
  },
});
