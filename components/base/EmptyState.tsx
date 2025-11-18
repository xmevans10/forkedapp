import { View, StyleSheet } from 'react-native';
import { Text } from './Text';
import { Button } from './Button';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import type { ComponentType } from 'react';

export interface EmptyStateProps {
  /** Icon component or Ionicon name string */
  icon?: ComponentType<any> | string;
  /** Title text */
  title: string;
  /** Description text */
  description?: string;
  /** Action button label */
  actionLabel?: string;
  /** Action button handler */
  onAction?: () => void;
  /** Custom className for NativeWind */
  className?: string;
}

export const EmptyState = ({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  className = '',
}: EmptyStateProps) => {
  const { colors } = useTheme();

  return (
    <View style={styles.container} className={className}>
      {Icon && (
        <View style={styles.iconContainer}>
          {typeof Icon === 'string' ? (
            <Ionicons name={Icon as any} size={64} color={colors.textTertiary} />
          ) : (
            <Icon size={64} color={colors.textTertiary} strokeWidth={1.5} />
          )}
        </View>
      )}
      
      <Text
        size="xl"
        weight="bold"
        style={{ color: colors.text, textAlign: 'center' }}
        className="mb-2"
      >
        {title}
      </Text>

      {description && (
        <Text
          size="base"
          style={{ color: colors.textSecondary, textAlign: 'center' }}
          className="mb-8"
        >
          {description}
        </Text>
      )}

      {actionLabel && onAction && (
        <View style={{ marginTop: 8 }}>
          <Button onPress={onAction} variant="primary">
            {actionLabel}
          </Button>
        </View>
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