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
