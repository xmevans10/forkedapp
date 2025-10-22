/**
 * QuotaProgressCard Component
 * Displays current usage with progress bars and upgrade prompts
 */

import React, { useState, useEffect } from 'react';
import { View, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { Card, Text } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import { useBillingStore } from '@stores';
import type { UsageData, UserEntitlement } from '@types/billing';

interface QuotaProgressCardProps {
  userId: string;
  onUpgrade?: () => void;
  compact?: boolean;
}

export function QuotaProgressCard({ userId, onUpgrade, compact = false }: QuotaProgressCardProps) {
  const { colors } = useTheme();
  const { entitlement, usage, loading, fetchEntitlement, fetchUsage } = useBillingStore();
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadData();
  }, [userId]);

  const loadData = async () => {
    setRefreshing(true);
    await Promise.all([fetchEntitlement(userId), fetchUsage(userId)]);
    setRefreshing(false);
  };

  const handleRefresh = () => {
    loadData();
  };

  if (loading && !entitlement && !usage) {
    return (
      <Card style={styles.card}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text size="sm" style={{ color: colors.textSecondary, marginTop: 8 }}>
            Loading usage...
          </Text>
        </View>
      </Card>
    );
  }

  if (!entitlement || !usage) {
    return null;
  }

  const recipesPercentage = (usage.recipes_used / entitlement.recipes_quota) * 100;
  const imagesPercentage = entitlement.unlimited_images
    ? 0
    : (usage.images_used / entitlement.images_quota) * 100;

  const getProgressColor = (percentage: number): string => {
    if (percentage < 50) return '#10B981'; // green
    if (percentage < 80) return '#F59E0B'; // yellow
    return '#EF4444'; // red
  };

  const recipesColor = getProgressColor(recipesPercentage);
  const imagesColor = getProgressColor(imagesPercentage);

  const showUpgradeButton =
    entitlement.tier === 'free' && (recipesPercentage > 70 || imagesPercentage > 70);

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <Card style={[styles.card, compact && styles.cardCompact]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text size={compact ? 'sm' : 'md'} weight="semibold">
            Usage This Month
          </Text>
          <View style={[styles.tierBadge, { backgroundColor: colors.primary + '20' }]}>
            <Text size="xs" weight="semibold" style={{ color: colors.primary }}>
              {entitlement.tier.toUpperCase()}
            </Text>
          </View>
        </View>
        <TouchableOpacity onPress={handleRefresh} disabled={refreshing} style={styles.refreshButton}>
          <Ionicons
            name="refresh"
            size={20}
            color={refreshing ? colors.textSecondary : colors.text}
          />
        </TouchableOpacity>
      </View>

      {/* Recipe Progress */}
      <View style={[styles.progressSection, compact && styles.progressSectionCompact]}>
        <View style={styles.progressHeader}>
          <View style={styles.progressLabelContainer}>
            <Ionicons name="restaurant" size={16} color={colors.text} />
            <Text size="sm" style={{ color: colors.text }}>
              Recipes
            </Text>
          </View>
          <Text size="sm" weight="semibold" style={{ color: recipesColor }}>
            {usage.recipes_used} / {entitlement.recipes_quota}
          </Text>
        </View>
        <View style={[styles.progressBarBg, { backgroundColor: colors.border }]}>
          <View
            style={[
              styles.progressBarFill,
              {
                backgroundColor: recipesColor,
                width: `${Math.min(recipesPercentage, 100)}%`,
              },
            ]}
          />
        </View>
      </View>

      {/* Image Progress */}
      <View style={[styles.progressSection, compact && styles.progressSectionCompact]}>
        <View style={styles.progressHeader}>
          <View style={styles.progressLabelContainer}>
            <Ionicons name="image" size={16} color={colors.text} />
            <Text size="sm" style={{ color: colors.text }}>
              Images
            </Text>
          </View>
          <Text size="sm" weight="semibold" style={{ color: imagesColor }}>
            {entitlement.unlimited_images
              ? `${usage.images_used} (Unlimited)`
              : `${usage.images_used} / ${entitlement.images_quota}`}
          </Text>
        </View>
        {!entitlement.unlimited_images && (
          <View style={[styles.progressBarBg, { backgroundColor: colors.border }]}>
            <View
              style={[
                styles.progressBarFill,
                {
                  backgroundColor: imagesColor,
                  width: `${Math.min(imagesPercentage, 100)}%`,
                },
              ]}
            />
          </View>
        )}
      </View>

      {/* Period Info */}
      {!compact && (
        <View style={[styles.footer, { borderTopColor: colors.border }]}>
          <View style={styles.footerRow}>
            <Ionicons name="calendar-outline" size={16} color={colors.textSecondary} />
            <Text size="xs" style={{ color: colors.textSecondary }}>
              Resets on {formatDate(entitlement.current_period_end)}
            </Text>
          </View>
          {showUpgradeButton && onUpgrade && (
            <TouchableOpacity
              onPress={onUpgrade}
              style={[styles.upgradeButton, { backgroundColor: colors.primary }]}
            >
              <Text size="xs" weight="semibold" style={{ color: '#FFFFFF' }}>
                Upgrade
              </Text>
              <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
            </TouchableOpacity>
          )}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
  },
  cardCompact: {
    padding: 12,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tierBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  refreshButton: {
    padding: 4,
  },
  progressSection: {
    marginBottom: 16,
  },
  progressSectionCompact: {
    marginBottom: 12,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  progressBarBg: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    marginTop: 4,
    borderTopWidth: 1,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  upgradeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
});

