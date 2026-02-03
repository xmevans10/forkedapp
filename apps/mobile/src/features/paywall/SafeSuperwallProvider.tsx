import { Component, type ReactNode } from 'react';
import { SuperwallContext, SuperwallProvider } from 'expo-superwall';

import { log } from '@/lib/logger';

type Props = {
  apiKeys: {
    ios: string;
    android: string;
  };
  children: ReactNode;
};

type State = {
  hasError: boolean;
};

export class SafeSuperwallProvider extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(error: Error): State {
    if (error.message?.includes('Cannot find native module') || error.message?.includes('SuperwallExpo')) {
      log.warn('Superwall native module not available (expected in some dev builds)');
      return { hasError: true };
    }
    throw error;
  }

  componentDidCatch(error: Error) {
    if (!error.message?.includes('Cannot find native module') && !error.message?.includes('SuperwallExpo')) {
      log.error('SuperwallProvider crashed', { message: error.message });
    }
  }

  render() {
    if (this.state.hasError) {
      // Keep the context set so `usePlacement` doesn't throw.
      return <SuperwallContext.Provider value={true}>{this.props.children}</SuperwallContext.Provider>;
    }

    try {
      return <SuperwallProvider apiKeys={this.props.apiKeys}>{this.props.children}</SuperwallProvider>;
    } catch (error) {
      log.warn('Failed to initialize SuperwallProvider', { message: error instanceof Error ? error.message : String(error) });
      return <SuperwallContext.Provider value={true}>{this.props.children}</SuperwallContext.Provider>;
    }
  }
}
