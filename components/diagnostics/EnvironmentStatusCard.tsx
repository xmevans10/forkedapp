import { View, StyleSheet } from 'react-native';
import { Text, Button, Card } from '@components/base';
import { useTheme } from '@contexts';
import type { DetailedSchemaCheck, QuotaFunctionsCheck } from '@services/supabase';

interface EnvironmentStatusCardProps {
  supabaseUrl: string;
  projectRef: string;
  expectedProjectRef: string;
  maskedAnon: string;
  geminiConfigured: boolean | null;
  geminiStatusLabel: string;
  bflConfigured: boolean | null;
  bflStatusLabel: string;
  scheme: string;
  schemaHealthError?: string | null;
  environmentWarnings: string[];
  connectionStatus: { success: boolean; message: string } | null;
  connectionLoading: boolean;
  schemaCheck: DetailedSchemaCheck | null;
  schemaCheckLoading: boolean;
  functionsCheck: QuotaFunctionsCheck | null;
  functionsCheckLoading: boolean;
  subscriptionsTableCheck: { exists: boolean; error?: string } | null;
  subscriptionsTableCheckLoading: boolean;
  onTestConnection: () => void;
  onShowRunbook: () => void;
  onShowCacheInstructions: () => void;
}

export function EnvironmentStatusCard({
  supabaseUrl,
  projectRef,
  expectedProjectRef,
  maskedAnon,
  geminiConfigured,
  geminiStatusLabel,
  bflConfigured,
  bflStatusLabel,
  scheme,
  schemaHealthError,
  environmentWarnings,
  connectionStatus,
  connectionLoading,
  schemaCheck,
  schemaCheckLoading,
  functionsCheck,
  functionsCheckLoading,
  subscriptionsTableCheck,
  subscriptionsTableCheckLoading,
  onTestConnection,
  onShowRunbook,
  onShowCacheInstructions,
}: EnvironmentStatusCardProps) {
  const { colors } = useTheme();

  return (
    <Card style={{ marginBottom: 20 }}>
      <Text size="base" weight="semibold" style={{ color: colors.text, marginBottom: 8 }}>
        Environment Health
      </Text>

      <View style={styles.statRow}>
        <Text size="xs" style={{ color: colors.textSecondary }}>Supabase URL</Text>
        <Text size="xs" style={{ color: colors.text }}>{supabaseUrl}</Text>
      </View>
      <View style={styles.statRow}>
        <Text size="xs" style={{ color: colors.textSecondary }}>Project Ref</Text>
        <Text size="xs" style={{ color: projectRef === expectedProjectRef ? colors.text : colors.error }}>
          {projectRef}
        </Text>
      </View>
      <View style={styles.statRow}>
        <Text size="xs" style={{ color: colors.textSecondary }}>Anon Key</Text>
        <Text size="xs" style={{ color: colors.text }}>{maskedAnon}</Text>
      </View>
      <View style={styles.statRow}>
        <Text size="xs" style={{ color: colors.textSecondary }}>Gemini API Key</Text>
        <Text
          size="xs"
          style={{
            color: geminiConfigured === false ? colors.error : geminiConfigured === true ? colors.text : colors.textSecondary,
          }}
        >
          {geminiStatusLabel}
        </Text>
      </View>
      <View style={styles.statRow}>
        <Text size="xs" style={{ color: colors.textSecondary }}>BFL API Key</Text>
        <Text
          size="xs"
          style={{
            color: bflConfigured === false ? colors.error : bflConfigured === true ? colors.text : colors.textSecondary,
          }}
        >
          {bflStatusLabel}
        </Text>
      </View>
      <View style={styles.statRow}>
        <Text size="xs" style={{ color: colors.textSecondary }}>App Scheme</Text>
        <Text size="xs" style={{ color: scheme === 'forked' ? colors.text : colors.error }}>{scheme}</Text>
      </View>
      <View style={styles.statRow}>
        <Text size="xs" style={{ color: colors.textSecondary }}>Schema Health</Text>
        <Text size="xs" style={{ color: schemaHealthError ? colors.error : colors.success }}>
          {schemaHealthError ? '✗ Failed' : '✓ OK'}
        </Text>
      </View>

      {/* Detailed Schema Column Verification */}
      {schemaCheckLoading ? (
        <View style={styles.statRow}>
          <Text size="xs" style={{ color: colors.textSecondary }}>Checking columns...</Text>
        </View>
      ) : schemaCheck && (
        <>
          <View style={[styles.divider, { backgroundColor: colors.border, marginVertical: 8 }]} />
          <Text size="xs" weight="semibold" style={{ color: colors.text, marginBottom: 6 }}>
            Required Columns:
          </Text>
          <View style={styles.statRow}>
            <Text size="xs" style={{ color: colors.textSecondary }}>  meal_type</Text>
            <Text size="xs" style={{ color: schemaCheck.columns.meal_type ? colors.success : colors.error }}>
              {schemaCheck.columns.meal_type ? '✓' : '✗'}
            </Text>
          </View>
          <View style={styles.statRow}>
            <Text size="xs" style={{ color: colors.textSecondary }}>  spice_level</Text>
            <Text size="xs" style={{ color: schemaCheck.columns.spice_level ? colors.success : colors.error }}>
              {schemaCheck.columns.spice_level ? '✓' : '✗'}
            </Text>
          </View>
          <View style={styles.statRow}>
            <Text size="xs" style={{ color: colors.textSecondary }}>  course_type</Text>
            <Text size="xs" style={{ color: schemaCheck.columns.course_type ? colors.success : colors.error }}>
              {schemaCheck.columns.course_type ? '✓' : '✗'}
            </Text>
          </View>
          <View style={styles.statRow}>
            <Text size="xs" style={{ color: colors.textSecondary }}>  custom_tags</Text>
            <Text size="xs" style={{ color: schemaCheck.columns.custom_tags ? colors.success : colors.error }}>
              {schemaCheck.columns.custom_tags ? '✓' : '✗'}
            </Text>
          </View>
          <View style={styles.statRow}>
            <Text size="xs" style={{ color: colors.textSecondary }}>  caption</Text>
            <Text size="xs" style={{ color: schemaCheck.columns.caption ? colors.success : colors.error }}>
              {schemaCheck.columns.caption ? '✓' : '✗'}
            </Text>
          </View>
          {schemaCheck.missingColumns.length > 0 && (
            <Text size="xs" style={{ color: colors.error, marginTop: 8, fontStyle: 'italic' }}>
              Missing: {schemaCheck.missingColumns.join(', ')}
            </Text>
          )}
        </>
      )}

      {/* Subscriptions Table Verification */}
      <View style={[styles.divider, { backgroundColor: colors.border, marginVertical: 8 }]} />
      <Text size="xs" weight="semibold" style={{ color: colors.text, marginBottom: 6 }}>
        Subscriptions Table:
      </Text>
      {subscriptionsTableCheckLoading ? (
        <View style={styles.statRow}>
          <Text size="xs" style={{ color: colors.textSecondary }}>Checking table...</Text>
        </View>
      ) : subscriptionsTableCheck && (
        <>
          <View style={styles.statRow}>
            <Text size="xs" style={{ color: colors.textSecondary }}>  subscriptions</Text>
            <Text size="xs" style={{ color: subscriptionsTableCheck.exists ? colors.success : colors.error }}>
              {subscriptionsTableCheck.exists ? '✓' : '✗'}
            </Text>
          </View>
          {!subscriptionsTableCheck.exists && subscriptionsTableCheck.error && (
            <View style={[styles.warningBox, { borderColor: colors.error, marginTop: 8 }]}>
              <Text size="xs" style={{ color: colors.error }}>
                {subscriptionsTableCheck.error}
              </Text>
            </View>
          )}
        </>
      )}

      {/* Quota Functions Verification */}
      <View style={[styles.divider, { backgroundColor: colors.border, marginVertical: 8 }]} />
      <Text size="xs" weight="semibold" style={{ color: colors.text, marginBottom: 6 }}>
        Quota Functions:
      </Text>
      {functionsCheckLoading ? (
        <View style={styles.statRow}>
          <Text size="xs" style={{ color: colors.textSecondary }}>Checking functions...</Text>
        </View>
      ) : functionsCheck && (
        <>
          <View style={styles.statRow}>
            <Text size="xs" style={{ color: colors.textSecondary }}>  can_user_generate_recipe</Text>
            <Text size="xs" style={{ color: functionsCheck.functions.can_user_generate_recipe ? colors.success : colors.error }}>
              {functionsCheck.functions.can_user_generate_recipe ? '✓' : '✗'}
            </Text>
          </View>
          <View style={styles.statRow}>
            <Text size="xs" style={{ color: colors.textSecondary }}>  can_user_generate_image</Text>
            <Text size="xs" style={{ color: functionsCheck.functions.can_user_generate_image ? colors.success : colors.error }}>
              {functionsCheck.functions.can_user_generate_image ? '✓' : '✗'}
            </Text>
          </View>
          <View style={styles.statRow}>
            <Text size="xs" style={{ color: colors.textSecondary }}>  get_user_current_usage</Text>
            <Text size="xs" style={{ color: functionsCheck.functions.get_user_current_usage ? colors.success : colors.error }}>
              {functionsCheck.functions.get_user_current_usage ? '✓' : '✗'}
            </Text>
          </View>
          {functionsCheck.missingFunctions.length > 0 && (
            <View style={[styles.warningBox, { borderColor: colors.error, marginTop: 8 }]}>
              <Text size="xs" style={{ color: colors.error, marginBottom: 6 }}>
                <Text weight="semibold">Missing Functions:</Text> {functionsCheck.missingFunctions.join(', ')}
              </Text>
              <Text size="xs" style={{ color: colors.error, marginBottom: 6 }}>
                Run migration 021_create_billing_functions.sql on your Supabase project.
              </Text>
              <Text size="xs" style={{ color: colors.error }}>
                After applying, run: SELECT pg_notify('pgrst','reload schema');
              </Text>
            </View>
          )}
        </>
      )}

      <Text
        size="xs"
        style={{
          color: connectionStatus?.success === false ? colors.error : colors.success,
          marginTop: 12,
          marginBottom: 8,
        }}
      >
        {connectionLoading
          ? 'Checking connection…'
          : connectionStatus?.message || 'Tap below to re-run connection test.'}
      </Text>

      {schemaHealthError && (
        <View style={[styles.warningBox, { borderColor: colors.error, marginTop: 12 }]}>
          <Text size="xs" style={{ color: colors.error, marginBottom: 6 }}>
            <Text weight="semibold">Schema Validation Failed:</Text>
          </Text>
          <Text size="xs" style={{ color: colors.error, marginBottom: 6 }}>
            {schemaHealthError}
          </Text>
          <Text size="xs" style={{ color: colors.error }}>
            See docs/runbooks/env-verification.md for resolution steps.
          </Text>
        </View>
      )}

      {environmentWarnings.length > 0 && (
        <View style={[styles.warningBox, { borderColor: colors.error }]}>
          {environmentWarnings.map((warning, index) => (
            <Text
              key={index}
              size="xs"
              style={{ color: colors.error, marginBottom: index === environmentWarnings.length - 1 ? 0 : 6 }}
            >
              • {warning}
            </Text>
          ))}
        </View>
      )}

      <Button
        variant="secondary"
        size="sm"
        onPress={onTestConnection}
        style={{ marginBottom: 12 }}
        disabled={connectionLoading}
      >
        {connectionLoading ? 'Testing…' : 'Re-run Connection Test'}
      </Button>
      <Button
        variant="secondary"
        size="sm"
        onPress={onShowRunbook}
        style={{ marginBottom: 12 }}
      >
        Open Env Runbook Steps
      </Button>
      <Button
        variant="secondary"
        size="sm"
        onPress={onShowCacheInstructions}
      >
        Metro Cache Instructions
      </Button>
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
  warningBox: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    backgroundColor: 'rgba(244, 67, 54, 0.08)',
  },
});



