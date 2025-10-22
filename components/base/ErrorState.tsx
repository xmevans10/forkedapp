import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './Text';
import { Button } from './Button';
import { useTheme } from '@contexts';

export interface ErrorStateProps {
  /** Error title */
  title?: string;
  /** Error message */
  message?: string;
  /** Retry button label */
  retryLabel?: string;
  /** Retry handler */
  onRetry?: () => void;
  /** Custom className for NativeWind */
  className?: string;
}

export const ErrorState = ({
  title = 'Something went wrong',
  message = 'We encountered an error. Please try again.',
  retryLabel = 'Try Again',
  onRetry,
  className = '',
}: ErrorStateProps) => {
  const { colors } = useTheme();

  return (
    <View style={styles.container} className={className}>
      <View style={styles.iconContainer}>
        <Ionicons name="alert-circle" size={64} color={colors.error} />
      </View>
      
      <Text
        size="xl"
        weight="bold"
        style={{ color: colors.text, textAlign: 'center' }}
        className="mb-2"
      >
        {title}
      </Text>

      {message && (
        <Text
          size="base"
          style={{ color: colors.textSecondary, textAlign: 'center' }}
          className="mb-6"
        >
          {message}
        </Text>
      )}

      {onRetry && (
        <Button onPress={onRetry} variant="primary">
          {retryLabel}
        </Button>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  iconContainer: {
    marginBottom: 24,
  },
});

