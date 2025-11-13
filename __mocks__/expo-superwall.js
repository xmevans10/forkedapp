module.exports = {
  configure: jest.fn(),
  identify: jest.fn(),
  reset: jest.fn(),
  setUserAttributes: jest.fn(),
  usePlacement: jest.fn(() => ({
    registerPlacement: jest.fn().mockResolvedValue(undefined),
  })),
  SuperwallProvider: jest.fn().mockImplementation(({ children }) => children),
  useSuperwall: jest.fn(() => ({
    subscriptionStatus: 'unknown',
    isSubscribed: false,
  })),
  useSuperwallEvents: jest.fn(() => ({
    onPresent: jest.fn(),
    onDismiss: jest.fn(),
  })),
  useUser: jest.fn(() => ({
    userId: 'test-user',
    attributes: {},
  })),
};

