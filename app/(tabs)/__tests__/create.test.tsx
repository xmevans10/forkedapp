/**
 * Tests for Create Screen
 * Tests quota and rate limit banner rendering
 */

import { render, screen, fireEvent } from '@testing-library/react-native';

// Mock dependencies
jest.mock('@hooks/useRecipeGenerationFlow', () => ({
  useRecipeGenerationFlow: jest.fn(),
}));

jest.mock('@hooks/useQuotaState', () => ({
  useQuotaState: jest.fn(() => ({
    usage: {
      tier: 'free',
      recipes: { remaining: 3, limit: 3, unlimited: false },
      periodEnd: null,
    },
    loading: false,
  })),
}));

jest.mock('@hooks', () => ({
  useNotification: () => ({
    bannerVisible: false,
    bannerMessage: '',
    bannerType: 'info',
    showBanner: jest.fn(),
    dismissBanner: jest.fn(),
  }),
}));

jest.mock('@contexts', () => ({
  useTheme: () => ({
    colors: {
      background: '#fff',
      text: '#000',
      divider: '#ccc',
      warning: '#ffa000',
      onWarning: '#000',
      error: '#d32f2f',
    },
  }),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
  }),
  useSafeAreaInsets: () => ({
    top: 0,
    bottom: 0,
  }),
}));

jest.mock('@services/userQuota', () => ({
  checkRecipeQuota: jest.fn().mockResolvedValue({
    canGenerate: true,
    reason: null,
  }),
}));

jest.mock('@utils/telemetry', () => ({
  logTelemetry: jest.fn(),
}));

jest.mock('@components/create', () => ({
  ComposeForm: ({ onGenerate }: any) => (
    <div data-testid="compose-form">
      <button onClick={() => onGenerate('test prompt', 'standard')} data-testid="generate-btn">
        Generate
      </button>
    </div>
  ),
  CreateHeader: () => null,
}));

const CreateScreen = require('../create').default;

jest.mock('@components/base', () => {
  const React = require('react');
  const { Text, View } = require('react-native');

  return {
    Logo: () => React.createElement(View, null),
    Text,
    BannerNotification: ({ visible, message }: any) =>
      visible ? React.createElement(Text, null, message) : null,
  };
});

jest.mock('@expo/vector-icons', () => ({
  Ionicons: ({ name }: any) => <span data-testid={`icon-${name}`}>{name}</span>,
}));

jest.mock('@stores/authStore', () => ({
  useAuthStore: () => ({
    user: { id: 'test-user-id', email: 'test@example.com' },
    isPro: false,
    subscriptionStatus: 'free',
  }),
}));

jest.mock('@hooks/useQuotaState', () => ({
  useQuotaState: () => ({
    usage: {
      tier: 'free',
      recipes: { remaining: 3, limit: 5, unlimited: false },
      images: { remaining: 1, limit: 2, unlimited: false },
      periodEnd: '2025-02-01T00:00:00Z',
    },
    loading: false,
    updateFromEdgeQuota: jest.fn(),
  }),
}));

const { useRecipeGenerationFlow } = require('@hooks/useRecipeGenerationFlow');

describe('CreateScreen - Quota & Rate Limit Banners', () => {
  const createDefaultFlow = () => ({
    handleGenerateRecipe: jest.fn(),
    isGenerating: false,
    bannerVisible: false,
    bannerMessage: '',
    bannerType: 'info',
    dismissBanner: jest.fn(),
    isQuotaBlocked: false,
    isQuotaModalVisible: false,
    dismissQuotaModal: jest.fn(),
  });


  const renderWithProviders = (component: React.ReactElement) => {
    return render(component);
  };

  beforeEach(() => {
    useRecipeGenerationFlow.mockReturnValue(createDefaultFlow());
  });

  it('renders banner when bannerVisible is true', () => {
    useRecipeGenerationFlow.mockReturnValue({
      ...createDefaultFlow(),
      bannerVisible: true,
      bannerMessage: 'Rate limited. Try again later.',
      bannerType: 'error',
    });

    renderWithProviders(<CreateScreen />);

    expect(screen.getByText('Rate limited. Try again later.')).toBeTruthy();
  });

  it('renders quota modal when quota is blocked', () => {
    useRecipeGenerationFlow.mockReturnValue({
      ...createDefaultFlow(),
      isQuotaModalVisible: true,
    });

    renderWithProviders(<CreateScreen />);

    expect(screen.getByText(/sorry!/i)).toBeTruthy();
    expect(screen.getByText(/more recipes at midnight/i)).toBeTruthy();
  });

  it('does not render banner or quota modal when hidden', () => {
    renderWithProviders(<CreateScreen />);

    expect(screen.queryByText('Rate limited. Try again later.')).toBeNull();
    expect(screen.queryByText(/sorry!/i)).toBeNull();
  });

  it('calls dismissQuotaModal when quota modal CTA is pressed', () => {
    const mockDismissQuotaModal = jest.fn();

    useRecipeGenerationFlow.mockReturnValue({
      ...createDefaultFlow(),
      isQuotaModalVisible: true,
      dismissQuotaModal: mockDismissQuotaModal,
    });

    renderWithProviders(<CreateScreen />);

    fireEvent.press(screen.getByText(/ok/i));
    expect(mockDismissQuotaModal).toHaveBeenCalled();
  });
});
