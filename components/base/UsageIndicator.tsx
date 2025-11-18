/**
 * Usage Indicator Component (Minimal)
 * Shows current usage status with a sleek progress bar for recipes
 */

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '@contexts';
import { Text } from './Text';
import { Ionicons } from '@expo/vector-icons';

export interface UsageData {
  tier: string;
  periodEnd?: string;
  recipes: {
    remaining?: number;
    limit?: number;
    unlimited: boolean;
  };
  billingStatus?: string;
  isOverQuota?: boolean;
  overageCostEstimate?: number;
}

interface UsageIndicatorProps {
  data: UsageData;
  compact?: boolean;
  showPeriodEnd?: boolean;
}

export const UsageIndicator: React.FC<UsageIndicatorProps> = ({
  data,
  compact = false,
  showPeriodEnd = true,
}) => {
  const { colors } = useTheme();

  // Safety guard for colors
  if (!colors) {
    return null;
  }

  // Get tier display name
  const getTierDisplay = (tier: string) => {
    switch (tier) {
      case 'unlimited': return 'Unlimited';
      case 'pro': return 'Pro';
      case 'plus': return 'Plus';
      case 'premium': return 'Premium';
      case 'free': return 'Free';
      default: return tier;
    }
  };

  // Format period end date
  const formatPeriodEnd = (dateString?: string) => {
    if (!dateString) return null;
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric'
      });
    } catch {
      return null;
    }
  };

  // Calculate progress percentage for non-unlimited tiers
  const getProgressPercentage = () => {
    if (data.recipes.unlimited || !data.recipes.limit) return null;
    if (data.recipes.remaining === undefined) return null;
    const used = data.recipes.limit - data.recipes.remaining;
    return Math.round((used / data.recipes.limit) * 100);
  };

  const tierDisplay = getTierDisplay(data.tier);
  const isUnlimited = data.recipes.unlimited;
  const periodEndFormatted = showPeriodEnd ? formatPeriodEnd(data.periodEnd) : null;
  const progressPercent = getProgressPercentage();

  if (compact) {
    // Compact version: just tier badge
    return (
      <View style={[styles.compactContainer, { backgroundColor: colors.cardBackground }]}>
        <Ionicons
          name={isUnlimited ? 'star' : 'person'}
          size={14}
          color={isUnlimited ? colors.accentPrimary : colors.textSecondary}
        />
        <Text size="sm" style={{ color: colors.textSecondary, marginLeft: 4 }}>
          {tierDisplay}
        </Text>
      </View>
    );
  }

  // Check for billing issues
  const hasBillingIssue = data.billingStatus === 'delinquent';
  const isOverQuota = data.isOverQuota === true;
  const overageCost = data.overageCostEstimate;

  return (
    <View style={[styles.container, {
      backgroundColor: colors.cardBackground,
      borderLeftWidth: hasBillingIssue ? 4 : 0,
      borderLeftColor: hasBillingIssue ? colors.error : 'transparent'
    }]}>
      {/* Header: Tier + Icon */}
      <View style={styles.header}>
        <Ionicons
          name={isUnlimited ? 'star' : hasBillingIssue ? 'warning' : 'flash'}
          size={16}
          color={isUnlimited ? colors.accentPrimary : hasBillingIssue ? colors.error : colors.text}
        />
        <Text size="sm" weight="medium" style={{ color: colors.text, marginLeft: 8, flex: 1 }}>
          {tierDisplay}
        </Text>
        {hasBillingIssue && (
          <Text size="xs" weight="semibold" style={{ color: colors.error }}>
            PAYMENT ISSUE
          </Text>
        )}
      </View>

      {/* Progress Bar or Unlimited Badge */}
      {isUnlimited ? (
        <View style={[styles.unlimitedBadge, { backgroundColor: colors.accentPrimary }]}>
          <Text size="xs" weight="semibold" style={{ color: 'white' }}>
            ∞ Unlimited
          </Text>
        </View>
      ) : (
        <View style={styles.progressSection}>
          {/* Progress Bar */}
          <View style={[styles.progressBar, { backgroundColor: colors.divider }]}>
            {progressPercent !== null && (
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${progressPercent}%`,
                    backgroundColor: progressPercent > 80 || isOverQuota ? '#dc2626' : colors.accentPrimary,
                  }
                ]}
              />
            )}
          </View>

          {/* Usage Text */}
          <View style={styles.usageRow}>
            <Text size="xs" style={{ color: isOverQuota ? colors.error : colors.textSecondary }}>
              {data.recipes.remaining !== undefined && data.recipes.limit ? (
                isOverQuota ? `Over limit by ${Math.abs(data.recipes.remaining)} recipes` : `${data.recipes.remaining} of ${data.recipes.limit} remaining`
              ) : (
                'Usage unknown'
              )}
            </Text>
            {periodEndFormatted && (
              <Text size="xs" style={{ color: colors.textTertiary }}>
                Renews {periodEndFormatted}
              </Text>
            )}
          </View>

          {/* Overage Cost Warning */}
          {overageCost && overageCost > 0 && (
            <View style={styles.overageWarning}>
              <Ionicons name="alert-circle" size={12} color={colors.error} />
              <Text size="xs" style={{ color: colors.error, marginLeft: 4 }}>
                Estimated overage: ${overageCost.toFixed(2)}
              </Text>
            </View>
          )}

          {/* Billing Issue Warning */}
          {hasBillingIssue && (
            <View style={styles.billingWarning}>
              <Ionicons name="card" size={12} color={colors.error} />
              <Text size="xs" style={{ color: colors.error, marginLeft: 4 }}>
                Payment method needs attention
              </Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 8,
    padding: 12,
    marginHorizontal: 16,
    marginVertical: 8,
  },
  compactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 16,
    alignSelf: 'flex-start',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  unlimitedBadge: {
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
  },
  progressSection: {
    gap: 8,
  },
  progressBar: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  usageRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  overageWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: 'rgba(220, 38, 38, 0.1)',
    borderRadius: 4,
  },
  billingWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: 'rgba(220, 38, 38, 0.1)',
    borderRadius: 4,
  },
});
