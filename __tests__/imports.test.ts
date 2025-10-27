/**
 * Test that all dependencies can be imported
 * This ensures the packages are properly installed
 */

describe('Dependency imports', () => {
  it('should not crash when importing lottie-react-native', () => {
    expect(() => {
      require('lottie-react-native');
    }).not.toThrow();
  });

  it('should not crash when importing flash-list', () => {
    expect(() => {
      require('@shopify/flash-list');
    }).not.toThrow();
  });

  it('should not crash when importing react-native-skia', () => {
    expect(() => {
      require('@shopify/react-native-skia');
    }).not.toThrow();
  });
});
