import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { spacing } from '@constants';

interface BulkActionsBarProps {
  selectedCount: number;
  totalCount: number;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  onBulkDelete: () => void;
  onBulkPublish?: () => void;
  isAllSelected: boolean;
}

export function BulkActionsBar({
  selectedCount,
  totalCount,
  onSelectAll,
  onDeselectAll,
  onBulkDelete,
  onBulkPublish,
  isAllSelected,
}: BulkActionsBarProps) {
  const { colors } = useTheme();

  if (selectedCount === 0) {
    return null;
  }

  return (
    <Animated.View
      entering={FadeInDown.springify()}
      exiting={FadeOutDown.springify()}
      style={[
        styles.container,
        {
          backgroundColor: colors.accentPrimary,
          shadowColor: colors.cardShadow,
        },
      ]}
    >
      <View style={styles.content}>
        {/* Selection Info */}
        <View style={styles.leftSection}>
          <TouchableOpacity
            onPress={onDeselectAll}
            style={styles.closeButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="close-circle" size={24} color={colors.background} />
          </TouchableOpacity>
          <View style={styles.countContainer}>
            <Text size="base" weight="bold" style={{ color: colors.background }}>
              {selectedCount}
            </Text>
            <Text size="sm" style={{ color: colors.background, opacity: 0.9, marginLeft: 4 }}>
              selected
            </Text>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.rightSection}>
          {!isAllSelected && selectedCount < totalCount && (
            <TouchableOpacity
              onPress={onSelectAll}
              style={styles.actionButton}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="checkmark-done" size={20} color={colors.background} />
              <Text size="xs" weight="medium" style={{ color: colors.background, marginLeft: 4 }}>
                All
              </Text>
            </TouchableOpacity>
          )}
          
          {onBulkPublish && (
            <TouchableOpacity
              onPress={onBulkPublish}
              style={[styles.actionButton, styles.publishButton, { backgroundColor: colors.background }]}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="cloud-upload-outline" size={20} color={colors.accentPrimary} />
              <Text size="xs" weight="bold" style={{ color: colors.accentPrimary, marginLeft: 4 }}>
                Publish
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            onPress={onBulkDelete}
            style={[styles.actionButton, styles.deleteButton, { backgroundColor: colors.error }]}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="trash-outline" size={20} color={colors.background} />
            <Text size="xs" weight="bold" style={{ color: colors.background, marginLeft: 4 }}>
              Delete
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 88, // Account for tab bar
    left: spacing.lg,
    right: spacing.lg,
    borderRadius: 16,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 12,
    zIndex: 1000,
  },
  content: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  closeButton: {
    marginRight: spacing.sm,
  },
  countContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
    borderRadius: 10,
    minHeight: 36,
  },
  publishButton: {
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  deleteButton: {
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
});
