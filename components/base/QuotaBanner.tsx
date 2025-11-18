/**
 * Quota Banner Component
 * Shows warnings for billing issues, quota exhaustion, and overage costs
 */

import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { useTheme } from '@contexts';
import { Text } from './Text';
import { Ionicons } from '@expo/vector-icons';
import type { UsageData } from './UsageIndicator';

export interface QuotaBannerProps {
  usageData: UsageData;
  onBillingAction?: () => void;
  onUpgradeAction?: () => void;
  compact?: boolean;
}

export const QuotaBanner: React.FC<QuotaBannerProps> = ({
  usageData,
  onBillingAction,
  onUpgradeAction,
  compact = false,
}) => {
  const { colors } = useTheme();

  // Safety guard for colors
  if (!colors) {
    return null;
  }

  // Determine what to show
  const hasBillingIssue = usageData.billingStatus === 'delinquent';
  const isOverQuota = usageData.isOverQuota === true;
  const hasOverageCost = (usageData.overageCostEstimate ?? 0) > 0;

  // Don't show banner if no issues
  if (!hasBillingIssue && !isOverQuota && !hasOverageCost) {
    return null;
  }

  // Prioritize billing issues over quota issues
  const isBillingBanner = hasBillingIssue;
  const isQuotaBanner = !hasBillingIssue && (isOverQuota || hasOverageCost);

  if (!isBillingBanner && !isQuotaBanner) {
    return null;
  }

  const bannerType = isBillingBanner ? 'billing' : 'quota';
  const bannerColor = bannerType === 'billing' ? colors.error : '#f59e0b'; // Orange for quota warnings

  if (compact) {
    // Compact version: just a small warning indicator
    return (
      <View style={[styles.compactContainer, { backgroundColor: bannerColor }]}>
        <Ionicons
          name={bannerType === 'billing' ? 'card' : 'alert-triangle'}
          size={14}
          color="white"
        />
        <Text size="xs" weight="semibold" style={{ color: 'white', marginLeft: 4 }}>
          {bannerType === 'billing' ? 'Payment Issue' : 'Quota Warning'}
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { borderLeftColor: bannerColor }]}>
      <View style={styles.content}>
        <View style={styles.iconContainer}>
          <Ionicons
            name={bannerType === 'billing' ? 'card' : 'alert-triangle'}
            size={20}
            color={bannerColor}
          />
        </View>

        <View style={styles.textContainer}>
          {isBillingBanner ? (
            <>
              <Text size="sm" weight="semibold" style={{ color: colors.text }}>
                Payment Method Issue
              </Text>
              <Text size="xs" style={{ color: colors.textSecondary, marginTop: 2 }}>
                Your payment method needs attention. Update it to continue generating recipes.
              </Text>
            </>
          ) : (
            <>
              <Text size="sm" weight="semibold" style={{ color: colors.text }}>
                {isOverQuota ? 'Recipe Limit Reached' : 'Approaching Recipe Limit'}
              </Text>
              <Text size="xs" style={{ color: colors.textSecondary, marginTop: 2 }}>
                {hasOverageCost ? (
                  <>You've exceeded your monthly limit. Estimated overage: ${usageData.overageCostEstimate?.toFixed(2)}</>
                ) : (
                  <>You're approaching your recipe generation limit for this month.</>
                )}
              </Text>
            </>
          )}
        </View>

        <View style={styles.actionsContainer}>
          {isBillingBanner && onBillingAction && (
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: bannerColor }]}
              onPress={onBillingAction}
            >
              <Text size="xs" weight="semibold" style={{ color: 'white' }}>
                Update Payment
              </Text>
            </TouchableOpacity>
          )}

          {isQuotaBanner && onUpgradeAction && (
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: bannerColor }]}
              onPress={onUpgradeAction}
            >
              <Text size="xs" weight="semibold" style={{ color: 'white' }}>
                Upgrade Plan
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderLeftWidth: 4,
    backgroundColor: '#fef3c7', // Light yellow background for warnings
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 8,
  },
  compactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
    marginHorizontal: 16,
    marginVertical: 4,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
  },
  iconContainer: {
    marginRight: 12,
    marginTop: 2,
  },
  textContainer: {
    flex: 1,
  },
  actionsContainer: {
    marginLeft: 12,
  },
  actionButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
