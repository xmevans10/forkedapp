/**
 * Biometric Authentication Service
 * Handles Face ID / Touch ID authentication using expo-local-authentication
 */

import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { useFeatureFlagStore } from '@stores/featureFlagStore';

const BIOMETRIC_ENABLED_KEY = 'forked.biometric.enabled';
const BIOMETRIC_LAST_AUTH_KEY = 'forked.biometric.lastAuth';

/**
 * Check if biometric authentication is available on this device
 */
export async function isBiometricAvailable(): Promise<boolean> {
  if (!useFeatureFlagStore.getState().getFlag('ENABLE_BIOMETRIC_AUTH')) {
    return false;
  }

  try {
    const compatible = await LocalAuthentication.hasHardwareAsync();
    if (!compatible) {
      return false;
    }

    const enrolled = await LocalAuthentication.isEnrolledAsync();
    return enrolled;
  } catch (error) {
    console.error('Error checking biometric availability:', error);
    return false;
  }
}

/**
 * Get the type of biometric authentication available
 */
export async function getBiometricType(): Promise<'face' | 'fingerprint' | 'iris' | 'none'> {
  try {
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    
    if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
      return 'face';
    } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
      return 'fingerprint';
    } else if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) {
      return 'iris';
    }
    
    return 'none';
  } catch (error) {
    console.error('Error getting biometric type:', error);
    return 'none';
  }
}

/**
 * Get user-friendly name for biometric type
 */
export async function getBiometricName(): Promise<string> {
  const type = await getBiometricType();
  
  if (Platform.OS === 'ios') {
    if (type === 'face') {
      return 'Face ID';
    } else if (type === 'fingerprint') {
      return 'Touch ID';
    }
  } else if (Platform.OS === 'android') {
    if (type === 'face') {
      return 'Face Unlock';
    } else if (type === 'fingerprint') {
      return 'Fingerprint';
    } else if (type === 'iris') {
      return 'Iris';
    }
  }
  
  return 'Biometric';
}

/**
 * Check if biometric authentication is enabled by user
 */
export async function isBiometricEnabled(): Promise<boolean> {
  try {
    const value = await SecureStore.getItemAsync(BIOMETRIC_ENABLED_KEY);
    return value === 'true';
  } catch (error) {
    console.error('Error checking biometric enabled:', error);
    return false;
  }
}

/**
 * Enable or disable biometric authentication
 */
export async function setBiometricEnabled(enabled: boolean): Promise<void> {
  try {
    if (enabled) {
      await SecureStore.setItemAsync(BIOMETRIC_ENABLED_KEY, 'true');
    } else {
      await SecureStore.deleteItemAsync(BIOMETRIC_ENABLED_KEY);
      // Also clear last auth timestamp
      await SecureStore.deleteItemAsync(BIOMETRIC_LAST_AUTH_KEY);
    }
  } catch (error) {
    console.error('Error setting biometric enabled:', error);
    throw error;
  }
}

/**
 * Authenticate using biometrics
 */
export async function authenticateWithBiometric(
  reason?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const available = await isBiometricAvailable();
    if (!available) {
      return { success: false, error: 'Biometric authentication is not available on this device' };
    }

    const enabled = await isBiometricEnabled();
    if (!enabled) {
      return { success: false, error: 'Biometric authentication is not enabled' };
    }

    const biometricName = await getBiometricName();
    const defaultReason = reason || `Use ${biometricName} to authenticate`;

    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: defaultReason,
      cancelLabel: 'Cancel',
      disableDeviceFallback: false,
      fallbackLabel: 'Use Passcode',
    });

    if (result.success) {
      // Store last successful auth timestamp
      await SecureStore.setItemAsync(BIOMETRIC_LAST_AUTH_KEY, Date.now().toString());
      return { success: true };
    } else {
      if (result.error === 'user_cancel') {
        return { success: false, error: 'Authentication cancelled' };
      } else if (result.error === 'user_fallback') {
        return { success: false, error: 'User chose to use passcode' };
      } else if (result.error === 'system_cancel') {
        return { success: false, error: 'Authentication was cancelled by the system' };
      } else if (result.error === 'not_available') {
        return { success: false, error: 'Biometric authentication is not available' };
      } else if (result.error === 'not_enrolled') {
        return { success: false, error: 'No biometric credentials enrolled' };
      }
      
      return { success: false, error: result.error || 'Authentication failed' };
    }
  } catch (error) {
    console.error('Biometric authentication error:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Authentication failed' 
    };
  }
}

/**
 * Check if biometric authentication should be required (e.g., on app launch)
 * Returns true if biometric is enabled and available, and enough time has passed since last auth
 */
export async function shouldRequireBiometric(
  maxTimeSinceLastAuth: number = 5 * 60 * 1000 // 5 minutes default
): Promise<boolean> {
  try {
    const available = await isBiometricAvailable();
    if (!available) {
      return false;
    }

    const enabled = await isBiometricEnabled();
    if (!enabled) {
      return false;
    }

    // Check last auth timestamp
    const lastAuthStr = await SecureStore.getItemAsync(BIOMETRIC_LAST_AUTH_KEY);
    if (!lastAuthStr) {
      return true; // Never authenticated, require it
    }

    const lastAuth = parseInt(lastAuthStr, 10);
    const timeSinceLastAuth = Date.now() - lastAuth;

    return timeSinceLastAuth > maxTimeSinceLastAuth;
  } catch (error) {
    console.error('Error checking if biometric should be required:', error);
    return false;
  }
}

