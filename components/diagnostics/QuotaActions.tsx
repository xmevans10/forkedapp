import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, Button, Card } from '@components/base';
import { useTheme } from '@contexts';
import { GEMINI_QUOTA } from '@constants/config';
import type { QuotaState } from '@services/quotaState';

interface QuotaActionsProps {
  quotaState: QuotaState | null;
  quotaLoading: boolean;
  isAllowed: boolean;
  nextRetryTime: number | null;
  onResetQuota: () => Promise<void>;
  onForceEnableImages: () => Promise<void>;
  onSyncQuotaFromBilling: () => Promise<void>;
}

export function QuotaActions({
  quotaState,
  quotaLoading,
  isAllowed,
  nextRetryTime,
  onResetQuota,
  onForceEnableImages,
  onSyncQuotaFromBilling,
}: QuotaActionsProps) {
  const { colors } = useTheme();

  return (
    <Card style={{ marginBottom: 20 }}>
      <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
        Gemini Quota Status
      </Text>
      
      {quotaLoading ? (
        <Text size="sm" style={{ color: colors.textSecondary }}>Loading...</Text>
      ) : quotaState ? (
        <>
          <View style={styles.statRow}>
            <Text size="base" style={{ color: colors.textSecondary }}>Image Generation</Text>
            <Text size="base" weight="bold" style={{ 
              color: !GEMINI_QUOTA.IMAGE_GENERATION_ENABLED 
                ? colors.textTertiary 
                : quotaState.imageGeneration.autoDisabled 
                  ? colors.error 
                  : colors.success 
            }}>
              {!GEMINI_QUOTA.IMAGE_GENERATION_ENABLED 
                ? 'Manually Disabled' 
                : quotaState.imageGeneration.autoDisabled 
                  ? 'Auto-Disabled' 
                  : 'Enabled'}
            </Text>
          </View>
          
          <View style={styles.statRow}>
            <Text size="sm" style={{ color: colors.textSecondary }}>  Image Failures</Text>
            <Text size="sm" style={{ color: colors.text }}>
              {quotaState.imageGeneration.consecutiveFailures} / {GEMINI_QUOTA.MAX_QUOTA_FAILURES}
            </Text>
          </View>
          
          <View style={styles.statRow}>
            <Text size="sm" style={{ color: colors.textSecondary }}>  Text Failures</Text>
            <Text size="sm" style={{ color: colors.text }}>
              {quotaState.textGeneration.consecutiveFailures}
            </Text>
          </View>
          
          {quotaState.imageGeneration.lastFailureTimestamp && (
            <View style={styles.statRow}>
              <Text size="sm" style={{ color: colors.textSecondary }}>  Last Failure</Text>
              <Text size="sm" style={{ color: colors.text }}>
                {new Date(quotaState.imageGeneration.lastFailureTimestamp).toLocaleString()}
              </Text>
            </View>
          )}
          
          {nextRetryTime && nextRetryTime > Date.now() && (
            <View style={styles.statRow}>
              <Text size="sm" style={{ color: colors.textSecondary }}>  Next Retry</Text>
              <Text size="sm" style={{ color: colors.text }}>
                {Math.ceil((nextRetryTime - Date.now()) / 1000 / 60)} min
              </Text>
            </View>
          )}
          
          <View style={[styles.divider, { backgroundColor: colors.border, marginVertical: 12 }]} />
          
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button 
              variant="secondary" 
              size="sm"
              onPress={onResetQuota}
              style={{ flex: 1 }}
            >
              Reset State
            </Button>
            
            {!isAllowed && (
              <Button 
                variant="primary" 
                size="sm"
                onPress={onForceEnableImages}
                style={{ flex: 1 }}
              >
                Force Enable
              </Button>
            )}
          </View>

          <Button 
            variant="secondary" 
            size="sm"
            onPress={onSyncQuotaFromBilling}
            style={{ marginTop: 8 }}
          >
            Sync from Billing
          </Button>
        </>
      ) : (
        <Text size="sm" style={{ color: colors.textSecondary }}>No quota data available</Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  divider: {
    height: 1,
  },
});





