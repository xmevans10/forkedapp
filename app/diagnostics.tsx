/**
 * Recipe Diagnostics Screen (Dev Only)
 * Shows recipe counts breakdown, data quality metrics, and manual migration controls
 */

import { View, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Text, Card } from '@components/base';
import { useTheme } from '@contexts';
import { useAuthStore, useRecipeStore } from '@stores';
import { useRecipeCounts, useQuotaState, useDevAccess } from '@hooks';
import { useDiagnostics } from '@hooks/useDiagnostics';
import { EnvironmentStatusCard } from '@components/diagnostics/EnvironmentStatusCard';
import { QuotaActions } from '@components/diagnostics/QuotaActions';
import { MigrationTools } from '@components/diagnostics/MigrationTools';
import { ValidationIssuesCard } from '@components/diagnostics/ValidationIssuesCard';

export default function DiagnosticsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { user, schemaHealthError } = useAuthStore();
  const hasDevAccess = useDevAccess();

  // Gate access - show fallback if no dev access
  if (!hasDevAccess) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text size="xl" weight="bold" style={{ color: colors.text, marginLeft: 12 }}>
            Recipe Diagnostics
          </Text>
        </View>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <Text size="lg" weight="semibold" style={{ color: colors.text, marginBottom: 12, textAlign: 'center' }}>
            Access Denied
          </Text>
          <Text size="base" style={{ color: colors.textSecondary, textAlign: 'center' }}>
            This screen is only available to authorized developers.
          </Text>
        </View>
      </SafeAreaView>
    );
  }
  const { counts, refetch } = useRecipeCounts(user?.id);
  const { savedRecipes, syncQueue, migrateLocalToDb, clearFailedSyncQueue } = useRecipeStore();
  const { state: quotaState, isAllowed, nextRetryTime, loading: quotaLoading, refresh: refreshQuota } = useQuotaState(true);

  const diagnostics = useDiagnostics({
    userId: user?.id,
    savedRecipes,
    syncQueue,
    migrateLocalToDb,
    clearFailedSyncQueue,
    onRefresh: refetch,
  });

  const refreshAll = async () => {
    await refetch();
    await refreshQuota();
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text size="xl" weight="bold" style={{ color: colors.text, marginLeft: 12 }}>
          Recipe Diagnostics
        </Text>
      </View>

      <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Environment Status Card */}
        <EnvironmentStatusCard
          supabaseUrl={diagnostics.supabaseUrl}
          projectRef={diagnostics.projectRef}
          expectedProjectRef={diagnostics.expectedProjectRef}
          maskedAnon={diagnostics.maskedAnon}
          geminiConfigured={diagnostics.geminiConfigured}
          geminiStatusLabel={diagnostics.geminiStatusLabel}
          bflConfigured={diagnostics.bflConfigured}
          bflStatusLabel={diagnostics.bflStatusLabel}
          scheme={Array.isArray(diagnostics.scheme) ? diagnostics.scheme[0] : diagnostics.scheme}
          schemaHealthError={schemaHealthError}
          environmentWarnings={diagnostics.environmentWarnings}
          connectionStatus={diagnostics.connectionStatus}
          connectionLoading={diagnostics.connectionLoading}
          schemaCheck={diagnostics.schemaCheck}
          schemaCheckLoading={diagnostics.schemaCheckLoading}
          functionsCheck={diagnostics.functionsCheck}
          functionsCheckLoading={diagnostics.functionsCheckLoading}
          subscriptionsTableCheck={diagnostics.subscriptionsTableCheck}
          subscriptionsTableCheckLoading={diagnostics.subscriptionsTableCheckLoading}
          onTestConnection={diagnostics.handleTestConnection}
          onShowRunbook={diagnostics.handleShowRunbook}
          onShowCacheInstructions={diagnostics.handleShowCacheInstructions}
        />

        {/* User Info */}
        <Card style={{ marginBottom: 20 }}>
          <Text size="base" weight="semibold" style={{ color: colors.text, marginBottom: 8 }}>
            User Info
          </Text>
          <Text size="sm" style={{ color: colors.textSecondary }}>
            ID: {user?.id || 'Not authenticated'}
          </Text>
          <Text size="sm" style={{ color: colors.textSecondary }}>
            Username: @{user?.username || 'N/A'}
          </Text>
          
          <View style={[styles.divider, { backgroundColor: colors.border, marginVertical: 12 }]} />
          
          <View style={styles.statRow}>
            <Text size="sm" style={{ color: colors.textSecondary }}>Session Payload Size</Text>
            <Text 
              size="sm" 
              weight="semibold"
              style={{ 
                color: diagnostics.sessionSize > 1.5 ? colors.error : diagnostics.sessionSize > 1.0 ? colors.warning || '#FF9800' : colors.success 
              }}
            >
              {diagnostics.sessionSize > 0 ? `${diagnostics.sessionSize.toFixed(2)} KB` : 'N/A'}
            </Text>
          </View>
          
          {diagnostics.sessionSize > 1.5 && (
            <View style={[styles.warningBox, { borderColor: colors.error, marginTop: 12 }]}>
              <Text size="xs" style={{ color: colors.error }}>
                <Text weight="semibold">Warning:</Text> Session payload is approaching the 2 KB SecureStore limit. 
                This may cause issues on iOS. Check console for 'securestore_payload_warning' events.
              </Text>
            </View>
          )}
          
          <Text size="xs" style={{ color: colors.textSecondary, fontStyle: 'italic', marginTop: 12 }}>
            Note: SecureStore has a 2 KB limit for session storage on iOS. Session payloads exceeding 1.5 KB will trigger warnings in logs. Check console for 'securestore_payload_warning' telemetry events.
          </Text>
        </Card>

        {/* Counts Breakdown */}
        <Card style={{ marginBottom: 20 }}>
          <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
            Recipe Counts
          </Text>
          
          <View style={styles.statRow}>
            <Text size="base" style={{ color: colors.textSecondary }}>Total</Text>
            <Text size="base" weight="bold" style={{ color: colors.accentPrimary }}>
              {counts.total}
            </Text>
          </View>
          
          <View style={styles.statRow}>
            <Text size="sm" style={{ color: colors.textSecondary }}>  Published (DB)</Text>
            <Text size="sm" style={{ color: colors.text }}>{counts.published}</Text>
          </View>
          
          <View style={styles.statRow}>
            <Text size="sm" style={{ color: colors.textSecondary }}>  Drafts (DB)</Text>
            <Text size="sm" style={{ color: colors.text }}>{counts.drafts}</Text>
          </View>
          
          <View style={styles.statRow}>
            <Text size="sm" style={{ color: colors.textSecondary }}>  Local Pending</Text>
            <Text size="sm" style={{ color: colors.text }}>{counts.localPending}</Text>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border, marginVertical: 12 }]} />
          
          <Text size="xs" style={{ color: colors.textSecondary, fontStyle: 'italic' }}>
            {counts.breakdown}
          </Text>
        </Card>

        {/* Data Quality */}
        <Card style={{ marginBottom: 20 }}>
          <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
            Data Quality
          </Text>
          
          <View style={styles.statRow}>
            <Text size="base" style={{ color: colors.textSecondary }}>Malformed Records</Text>
            <Text size="base" weight="bold" style={{ 
              color: diagnostics.malformedCount > 0 ? colors.error : colors.success 
            }}>
              {diagnostics.malformedCount}
            </Text>
          </View>
          
          <View style={styles.statRow}>
            <Text size="base" style={{ color: colors.textSecondary }}>Sync Queue Size</Text>
            <Text size="base" style={{ color: colors.text }}>{syncQueue.length}</Text>
          </View>
          
          <View style={styles.statRow}>
            <Text size="base" style={{ color: colors.textSecondary }}>Local Recipes</Text>
            <Text size="base" style={{ color: colors.text }}>{savedRecipes.length}</Text>
          </View>
        </Card>

        {/* Quota Actions */}
        <QuotaActions
          quotaState={quotaState}
          quotaLoading={quotaLoading}
          isAllowed={isAllowed}
          nextRetryTime={nextRetryTime}
          onResetQuota={async () => {
            await diagnostics.handleResetQuota();
            await refreshAll();
          }}
          onForceEnableImages={async () => {
            await diagnostics.handleForceEnableImages();
            await refreshAll();
          }}
          onSyncQuotaFromBilling={async () => {
            await diagnostics.handleSyncQuotaFromBilling();
            await refreshAll();
          }}
        />

        {/* Validation Issues */}
        <ValidationIssuesCard validationIssues={diagnostics.validationIssues} />

        {/* Migration Tools */}
        <MigrationTools
          syncQueueLength={syncQueue.length}
          onNormalize={diagnostics.handleNormalize}
          onMigrate={diagnostics.handleMigrate}
          onResetMigrationGuard={diagnostics.handleResetMigrationGuard}
          onCleanup={diagnostics.handleCleanup}
          onClearAllData={diagnostics.handleClearAllData}
          onClearSyncQueue={diagnostics.handleClearSyncQueue}
          onRefresh={refreshAll}
        />

        {/* Info */}
        <Card>
          <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 20 }}>
            <Text weight="semibold">Dev Tools:</Text> This screen is for development and debugging only. 
            Use the actions above to normalize malformed data, migrate local recipes to the database, 
            or clean up test data.
          </Text>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  backButton: {
    padding: 4,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  divider: {
    height: 1,
  },
  warningBox: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    backgroundColor: 'rgba(244, 67, 54, 0.08)',
  },
});
