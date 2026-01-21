import { useEffect, useMemo, useState } from 'react';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import { supabase, testConnection, checkSchemaColumns, checkQuotaFunctions, checkSubscriptionsTable, type DetailedSchemaCheck, type QuotaFunctionsCheck } from '@services/supabase';
import { normalizeLocalRecipes } from '@utils/migration';
import { validateRecipe } from '@utils/validation';
import { cleanupUserRecipes } from '@services/cleanup';
import { resetQuotaState, forceEnableImageGeneration, syncQuotaFromEntitlements } from '@services/quotaState';
import { useConfirmationDialog } from './useConfirmationDialog';
import { DIAGNOSTICS_TOKEN } from '@constants/config';

interface UseDiagnosticsProps {
  userId?: string;
  savedRecipes: any[];
  syncQueue: any[];
  migrateLocalToDb: () => Promise<{ migrated: number; failed: number }>;
  clearFailedSyncQueue: () => void;
  onRefresh: () => void;
}

export function useDiagnostics({
  userId,
  savedRecipes,
  syncQueue,
  migrateLocalToDb,
  clearFailedSyncQueue,
  onRefresh,
}: UseDiagnosticsProps) {
  const { showConfirmation } = useConfirmationDialog();

  // Environment constants
  const supabaseUrl = Constants.expoConfig?.extra?.SUPABASE_URL || 'Not configured';
  const supabaseAnon = Constants.expoConfig?.extra?.SUPABASE_ANON_KEY || 'Not configured';
  const expectedProjectRef = 'xfredxwoohlabzvopfkw';
  const projectRef = supabaseUrl.includes('://') ? supabaseUrl.split('://')[1]?.split('.')[0] ?? 'unknown' : 'unknown';
  const scheme = Constants.expoConfig?.scheme || 'forked';
  const maskedAnon =
    supabaseAnon && supabaseAnon !== 'Not configured'
      ? `${supabaseAnon.slice(0, 6)}…${supabaseAnon.slice(-4)}`
      : 'Not configured';

  interface RemoteEnvStatus {
    supabaseUrl: string;
    projectRef: string | null;
    secrets: {
      gemini: boolean;
      flux: boolean;
      googleVision: boolean;
      serviceRole: boolean;
    };
    timestamp: string;
  }

  // State
  const [envStatus, setEnvStatus] = useState<RemoteEnvStatus | null>(null);
  const [envStatusLoading, setEnvStatusLoading] = useState(false);
  const [envStatusError, setEnvStatusError] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<{ success: boolean; message: string } | null>(null);
  const [connectionLoading, setConnectionLoading] = useState(false);
  const [schemaCheck, setSchemaCheck] = useState<DetailedSchemaCheck | null>(null);
  const [schemaCheckLoading, setSchemaCheckLoading] = useState(false);
  const [functionsCheck, setFunctionsCheck] = useState<QuotaFunctionsCheck | null>(null);
  const [functionsCheckLoading, setFunctionsCheckLoading] = useState(false);
  const [subscriptionsTableCheck, setSubscriptionsTableCheck] = useState<{ exists: boolean; error?: string } | null>(null);
  const [subscriptionsTableCheckLoading, setSubscriptionsTableCheckLoading] = useState(false);
  const [sessionSize, setSessionSize] = useState<number>(0);
  const [validationIssues, setValidationIssues] = useState<Array<{
    timestamp: number;
    recipeId?: string;
    reasonCode?: string;
    errors: string[];
  }>>([]);

  // Calculate malformed count
  const malformedCount = savedRecipes.filter((r: any) => {
    const validation = validateRecipe(r);
    return !validation.valid;
  }).length;

  // Effects
  useEffect(() => {
    const loadValidationIssues = async () => {
      try {
        const telemetryBuffer = await AsyncStorage.getItem('telemetry_buffer');
        if (telemetryBuffer) {
          const events = JSON.parse(telemetryBuffer);
          const malformedEvents = events
            .filter((e: any) => e.event === 'malformed_recipe_displayed')
            .slice(-10)
            .map((e: any) => ({
              timestamp: e.data?.timestamp || Date.now(),
              recipeId: e.data?.recipe_id,
              reasonCode: e.data?.reasonCode,
              errors: e.data?.errors || [],
            }));
          setValidationIssues(malformedEvents);
        }
      } catch (error) {
        console.error('Failed to load validation issues:', error);
      }
    };
    loadValidationIssues();
  }, []);

  useEffect(() => {
    const runConnectionCheck = async () => {
      setConnectionLoading(true);
      try {
        const result = await testConnection();
        setConnectionStatus({ success: result.success, message: result.message });
      } catch (error) {
        setConnectionStatus({ success: false, message: String(error) });
      } finally {
        setConnectionLoading(false);
      }
    };
    runConnectionCheck();
  }, []);

  useEffect(() => {
    const runSchemaCheck = async () => {
      setSchemaCheckLoading(true);
      try {
        const result = await checkSchemaColumns();
        setSchemaCheck(result);
      } catch (error) {
        console.error('[Diagnostics] Schema check error:', error);
      } finally {
        setSchemaCheckLoading(false);
      }
    };
    runSchemaCheck();
  }, []);

  useEffect(() => {
    const runFunctionsCheck = async () => {
      setFunctionsCheckLoading(true);
      try {
        const result = await checkQuotaFunctions(userId);
        setFunctionsCheck(result);
      } catch (error) {
        console.error('[Diagnostics] Functions check error:', error);
      } finally {
        setFunctionsCheckLoading(false);
      }
    };
    if (userId) {
      runFunctionsCheck();
    }
  }, [userId]);

  useEffect(() => {
    const runSubscriptionsTableCheck = async () => {
      setSubscriptionsTableCheckLoading(true);
      try {
        const result = await checkSubscriptionsTable();
        setSubscriptionsTableCheck(result);
      } catch (error) {
        console.error('[Diagnostics] Subscriptions table check error:', error);
        setSubscriptionsTableCheck({ exists: false, error: String(error) });
      } finally {
        setSubscriptionsTableCheckLoading(false);
      }
    };
    runSubscriptionsTableCheck();
  }, []);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    const fetchEnvStatus = async () => {
      setEnvStatusLoading(true);
      setEnvStatusError(null);
      try {
        // Pass X-Diagnostics-Token header if available (required by edge function)
        const headers: Record<string, string> = {};
        if (DIAGNOSTICS_TOKEN) {
          headers['X-Diagnostics-Token'] = DIAGNOSTICS_TOKEN;
        }

        const { data, error } = await supabase.functions.invoke<RemoteEnvStatus>('diagnostics-env-status', {
          headers,
        });
        if (cancelled) return;
        if (error) {
          setEnvStatus(null);
          // Provide more specific error message for missing token
          if (error.message?.includes('Unauthorized') || error.status === 401) {
            setEnvStatusError(DIAGNOSTICS_TOKEN 
              ? 'Diagnostics token mismatch. Check EXPO_PUBLIC_DIAGNOSTICS_TOKEN.'
              : 'Diagnostics token not configured. Set EXPO_PUBLIC_DIAGNOSTICS_TOKEN.');
          } else {
            setEnvStatusError(error.message || 'Unknown diagnostics error');
          }
          return;
        }
        setEnvStatus(data);
      } catch (error) {
        if (cancelled) return;
        setEnvStatus(null);
        setEnvStatusError(error instanceof Error ? error.message : String(error));
      } finally {
        if (!cancelled) {
          setEnvStatusLoading(false);
        }
      }
    };

    fetchEnvStatus();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const geminiConfigured = envStatus?.secrets?.gemini ?? null;
  const bflConfigured = envStatus?.secrets?.flux ?? null;

  const geminiStatusLabel = geminiConfigured === true
    ? 'Configured via Edge Function'
    : geminiConfigured === false
      ? 'Not configured'
      : envStatusLoading
        ? 'Checking…'
        : envStatusError
          ? 'Unavailable'
          : 'Unknown';

  const bflStatusLabel = bflConfigured === true
    ? 'Configured via Edge Function'
    : bflConfigured === false
      ? 'Not configured'
      : envStatusLoading
        ? 'Checking…'
        : envStatusError
          ? 'Unavailable'
          : 'Unknown';

  const environmentWarnings = useMemo(() => {
    const warnings: string[] = [];

    if (supabaseUrl === 'Not configured') {
      warnings.push('Set EXPO_PUBLIC_SUPABASE_URL in your env file to point at the shared project.');
    } else if (projectRef !== expectedProjectRef) {
      warnings.push(
        `Connected to Supabase project "${projectRef}". Expected "${expectedProjectRef}". Update EXPO_PUBLIC_SUPABASE_URL and ANON key to avoid hitting the wrong database.`
      );
    }

    if (geminiConfigured === false) {
      warnings.push('GEMINI_API_KEY missing on Edge Functions. AI text generation will fail until it is set via Supabase secrets.');
    }

    if (bflConfigured === false) {
      warnings.push('BFL_API_KEY missing on Edge Functions. Image generation will fail until it is set via Supabase secrets.');
    }

    if (envStatusError) {
      warnings.push(`Unable to verify server secrets: ${envStatusError}`);
    }

    if (scheme !== 'forked') {
      warnings.push(`App scheme is "${scheme}". Deep links (OAuth, reset-password) require the "forked" scheme.`);
    }

    return warnings;
  }, [supabaseUrl, projectRef, expectedProjectRef, geminiConfigured, bflConfigured, envStatusError, scheme]);

  useEffect(() => {
    const checkSessionSize = async () => {
      try {
        const sessionStr = await SecureStore.getItemAsync('auth-session');
        if (sessionStr) {
          const sizeKB = new Blob([sessionStr]).size / 1024;
          setSessionSize(sizeKB);
        }
      } catch (error) {
        console.error('[Diagnostics] Error checking session size:', error);
      }
    };
    checkSessionSize();
  }, []);

  // Handlers
  const handleTestConnection = async () => {
    setConnectionLoading(true);
    try {
      const result = await testConnection();
      setConnectionStatus({ success: result.success, message: result.message });
    } catch (error) {
      setConnectionStatus({ success: false, message: String(error) });
    } finally {
      setConnectionLoading(false);
    }
  };

  const handleShowRunbook = () => {
    Alert.alert(
      'Environment Runbook',
      'See docs/runbooks/env-verification.md for full setup checks, including Metro cache clearing and Supabase key verification.'
    );
  };

  const handleShowCacheInstructions = () => {
    Alert.alert(
      'Clear Metro Cache',
      '1) Stop Expo CLI\n2) Run `rm -rf node_modules/.cache/metro`\n3) Run `npx expo start --clear`\n\nSee docs/runbooks/metro-cache.md for details.'
    );
  };

  const handleNormalize = async () => {
    try {
      const result = await normalizeLocalRecipes();
      Alert.alert(
        'Normalization Complete',
        `Normalized: ${result.normalized}\nQuarantined: ${result.quarantined}\nTotal: ${result.total}`,
        [{ text: 'OK', onPress: onRefresh }]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to normalize recipes');
      console.error('[Diagnostics] Normalize error:', error);
    }
  };

  const handleMigrate = async () => {
    showConfirmation({
      title: 'Migrate to Database',
      message: 'This will sync all local pending recipes to the database. Continue?',
      confirmText: 'Migrate',
      onConfirm: async () => {
        try {
          const result = await migrateLocalToDb();
          Alert.alert(
            'Migration Complete',
            `Migrated: ${result.migrated}\nFailed: ${result.failed}`,
            [{ text: 'OK', onPress: onRefresh }]
          );
        } catch (error) {
          Alert.alert('Error', 'Failed to migrate recipes');
          console.error('[Diagnostics] Migration error:', error);
        }
      },
    });
  };

  const handleResetMigrationGuard = async () => {
    showConfirmation({
      title: 'Reset Migration Guard',
      message: 'This will allow the migration process to run again. Use this after fixing validation or constraint issues.',
      confirmText: 'Reset',
      onConfirm: async () => {
        try {
          await AsyncStorage.removeItem(`migrated:${userId}`);
          Alert.alert('Success', 'Migration guard cleared. You can now retry migration.');
        } catch (error) {
          Alert.alert('Error', 'Failed to reset migration guard');
          console.error('[Diagnostics] Reset guard error:', error);
        }
      },
    });
  };

  const handleCleanup = async () => {
    if (!userId) {
      Alert.alert('Error', 'No user authenticated');
      return;
    }

    showConfirmation({
      title: 'Cleanup Database',
      message: 'This will DELETE ALL your recipes from the database. This cannot be undone!',
      confirmText: 'Delete All',
      confirmStyle: 'destructive',
      onConfirm: async () => {
        try {
          const result = await cleanupUserRecipes(userId);
          Alert.alert(
            'Cleanup Complete',
            `Deleted: ${result.deleted}\nErrors: ${result.errors.length}`,
            [{ text: 'OK', onPress: onRefresh }]
          );
        } catch (error) {
          Alert.alert('Error', 'Failed to cleanup recipes');
          console.error('[Diagnostics] Cleanup error:', error);
        }
      },
    });
  };

  const handleClearSyncQueue = () => {
    showConfirmation({
      title: 'Clear Sync Queue',
      message: `This will clear all ${syncQueue.length} pending sync entries. Failed recipe syncs will be discarded. Continue?`,
      confirmText: 'Clear Queue',
      confirmStyle: 'destructive',
      onConfirm: () => {
        clearFailedSyncQueue();
        onRefresh();
        Alert.alert('Success', 'Sync queue has been cleared.');
      },
    });
  };

  const handleResetQuota = async () => {
    showConfirmation({
      title: 'Reset Quota State',
      message: 'This will reset the Gemini quota state and clear any failure history. Continue?',
      confirmText: 'Reset',
      onConfirm: async () => {
        try {
          await resetQuotaState();
          await onRefresh();
          Alert.alert('Success', 'Quota state has been reset.');
        } catch (error) {
          Alert.alert('Error', 'Failed to reset quota state');
          console.error('[Diagnostics] Reset quota error:', error);
        }
      },
    });
  };

  const handleForceEnableImages = async () => {
    showConfirmation({
      title: 'Force Enable Image Generation',
      message: 'This will override any auto-disable state and enable image generation. Continue?',
      confirmText: 'Enable',
      onConfirm: async () => {
        try {
          await forceEnableImageGeneration();
          Alert.alert('Success', 'Image generation has been force-enabled.');
        } catch (error) {
          Alert.alert('Error', 'Failed to force-enable images');
          console.error('[Diagnostics] Force enable error:', error);
        }
      },
    });
  };

  const handleSyncQuotaFromBilling = async () => {
    try {
      await syncQuotaFromEntitlements('diagnostics');
      Alert.alert('Success', 'Local quota state synchronized with entitlements.');
    } catch (error) {
      console.error('[Diagnostics] Quota sync error:', error);
      Alert.alert('Error', 'Failed to synchronize quota state');
    }
  };

  const handleClearAllData = async () => {
    showConfirmation({
      title: 'Clear All Local Data',
      message: 'This will DELETE ALL local recipes, drafts, and app data from this device. This cannot be undone!\n\nThis includes:\n• All saved recipes\n• All draft recipes\n• Migration history\n• Sync queue\n• App preferences',
      confirmText: 'Clear Everything',
      confirmStyle: 'destructive',
      onConfirm: async () => {
        try {
          const keysToRemove = [
            'forked-recipe-storage',
            `migrated:${userId}`,
            'forked-auth-storage',
            'forked-notification-storage',
            'forked-social-storage'
          ];
          
          await AsyncStorage.multiRemove(keysToRemove);
          
          const allKeys = await AsyncStorage.getAllKeys();
          const forkedKeys = allKeys.filter(key => key.startsWith('forked-') || key.includes('migrated:'));
          if (forkedKeys.length > 0) {
            await AsyncStorage.multiRemove(forkedKeys);
          }
          
          Alert.alert(
            'Data Cleared',
            'All local data has been cleared. The app will restart to apply changes.',
            [{ text: 'OK' }]
          );
        } catch (error) {
          Alert.alert('Error', 'Failed to clear local data');
          console.error('[Diagnostics] Clear data error:', error);
        }
      },
    });
  };

  return {
    // Environment data
    supabaseUrl,
    projectRef,
    expectedProjectRef,
    maskedAnon,
    geminiConfigured,
    geminiStatusLabel,
    bflConfigured,
    bflStatusLabel,
    scheme,
    environmentWarnings,
    sessionSize,
    
    // Connection & schema
    connectionStatus,
    connectionLoading,
    schemaCheck,
    schemaCheckLoading,
    functionsCheck,
    functionsCheckLoading,
    subscriptionsTableCheck,
    subscriptionsTableCheckLoading,
    
    // Data quality
    malformedCount,
    validationIssues,
    
    // Handlers
    handleTestConnection,
    handleShowRunbook,
    handleShowCacheInstructions,
    handleNormalize,
    handleMigrate,
    handleResetMigrationGuard,
    handleCleanup,
    handleClearSyncQueue,
    handleResetQuota,
    handleForceEnableImages,
    handleSyncQuotaFromBilling,
    handleClearAllData,
  };
}
