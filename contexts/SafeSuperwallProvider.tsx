import { Component, ReactNode } from 'react';
import { SuperwallProvider } from 'expo-superwall';
import { SuperwallIdentityBridge } from './SuperwallIdentityBridge';

interface SafeSuperwallProviderProps {
  apiKeys: {
    ios: string;
    android: string;
  };
  children: ReactNode;
}

interface SafeSuperwallProviderState {
  hasError: boolean;
}

/**
 * Safe wrapper around SuperwallProvider that gracefully handles missing native module
 * This is needed during development before the native iOS build completes
 */
export class SafeSuperwallProvider extends Component<SafeSuperwallProviderProps, SafeSuperwallProviderState> {
  constructor(props: SafeSuperwallProviderProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): SafeSuperwallProviderState {
    // Check if error is related to missing native module
    if (error.message?.includes('Cannot find native module') || 
        error.message?.includes('SuperwallExpo')) {
      console.warn('[SafeSuperwallProvider] Native module not available. This is expected before the iOS build completes.');
      return { hasError: true };
    }
    // Re-throw other errors
    throw error;
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    // Only suppress native module errors
    if (!error.message?.includes('Cannot find native module') && 
        !error.message?.includes('SuperwallExpo')) {
      console.error('[SafeSuperwallProvider] Unexpected error:', error, errorInfo);
    }
  }

  render() {
    if (this.state.hasError) {
      // Render children without SuperwallProvider when native module is unavailable
      return this.props.children;
    }

    try {
      return (
        <SuperwallProvider apiKeys={this.props.apiKeys}>
          <SuperwallIdentityBridge />
          {this.props.children}
        </SuperwallProvider>
      );
    } catch (error) {
      // Fallback if SuperwallProvider itself throws
      console.warn('[SafeSuperwallProvider] Failed to initialize SuperwallProvider:', error);
      return this.props.children;
    }
  }
}
