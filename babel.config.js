module.exports = function(api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      [
        'module-resolver',
        {
          root: ['./'],
          alias: {
            '@components': './components',
            '@stores': './stores',
            '@services': './services',
            '@types': './types',
            '@constants': './constants',
            '@utils': './utils',
            '@hooks': './hooks',
            '@contexts': './contexts',
            '@assets': './assets',
            '@lib': './lib',
          },
        },
      ],
    ],
  };
};

