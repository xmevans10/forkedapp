const { getSentryExpoConfig } = require('@sentry/react-native/metro');
const { withNativeWind } = require('nativewind/metro');
const path = require('path');

const config = getSentryExpoConfig(__dirname);

// Add path aliases
config.resolver.alias = {
  '@components': path.resolve(__dirname, 'components'),
  '@stores': path.resolve(__dirname, 'stores'),
  '@services': path.resolve(__dirname, 'services'),
  '@types': path.resolve(__dirname, 'types'),
  '@constants': path.resolve(__dirname, 'constants'),
  '@utils': path.resolve(__dirname, 'utils'),
  '@hooks': path.resolve(__dirname, 'hooks'),
  '@contexts': path.resolve(__dirname, 'contexts'),
  '@assets': path.resolve(__dirname, 'assets'),
  '@lib': path.resolve(__dirname, 'lib'),
};

module.exports = withNativeWind(config, { input: './global.css' });
