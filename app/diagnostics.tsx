/**
 * Recipe Diagnostics Screen (Dev Only)
 * Shows recipe counts breakdown, data quality metrics, and manual migration controls
 */

import { View, ScrollView, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useEffect, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Text, Button, Card } from '@components/base';
import { useTheme } from '@contexts';
import { useAuthStore, useRecipeStore } from '@stores';
import { useRecipeCounts, useQuotaState } from '@hooks';
import { normalizeLocalRecipes } from '@utils/migration';
import { validateRecipe } from '@utils/validation';
import { cleanupUserRecipes } from '@services/cleanup';
import { resetQuotaState, forceEnableImageGeneration, syncQuotaFromEntitlements } from '@services/quotaState';
import { GEMINI_QUOTA } from '@constants/config';
import Constants from 'expo-constants';
import { testConnection, checkSchemaColumns, checkQuotaFunctions, type DetailedSchemaCheck, type QuotaFunctionsCheck, supabase } from '@services/supabase';
import * as SecureStore from 'expo-secure-store';
import { scheduleLocalNotification } from '@services/pushNotifications';

export default function DiagnosticsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { user, schemaHealthError } = useAuthStore();
  const { counts, loading, refetch } = useRecipeCounts(user?.id);
  const { savedRecipes, syncQueue, migrateLocalToDb, clearFailedSyncQueue } = useRecipeStore();
  const { state: quotaState, isAllowed, nextRetryTime, loading: quotaLoading, refresh: refreshQuota } = useQuotaState(true);
  const supabaseUrl = Constants.expoConfig?.extra?.SUPABASE_URL || 'Not configured';
  const supabaseAnon = Constants.expoConfig?.extra?.SUPABASE_ANON_KEY || 'Not configured';
  const expectedProjectRef = 'xfredxwoohlabzvopfkw';
  const projectRef = supabaseUrl.includes('://') ? supabaseUrl.split('://')[1]?.split('.')[0] ?? 'unknown' : 'unknown';
  const scheme = Constants.expoConfig?.scheme || 'forked';
  const geminiKey = Constants.expoConfig?.extra?.GEMINI_API_KEY;
  const geminiConfigured = Boolean(geminiKey);
  const bflKey = Constants.expoConfig?.extra?.BFL_API_KEY;
  const bflConfigured = Boolean(bflKey);
  const maskedAnon =
    supabaseAnon && supabaseAnon !== 'Not configured'
      ? `${supabaseAnon.slice(0, 6)}…${supabaseAnon.slice(-4)}`
      : 'Not configured';
  const maskedGeminiKey = geminiConfigured ? `${geminiKey!.slice(0, 4)}…${geminiKey!.slice(-4)}` : 'Not configured';
  const environmentWarnings: string[] = [];
  if (supabaseUrl === 'Not configured') {
    environmentWarnings.push('Set EXPO_PUBLIC_SUPABASE_URL in your env file to point at the shared project.');
  } else if (projectRef !== expectedProjectRef) {
    environmentWarnings.push(
      `Connected to Supabase project "${projectRef}". Expected "${expectedProjectRef}". Update EXPO_PUBLIC_SUPABASE_URL and ANON key to avoid hitting the wrong database.`
    );
  }
  if (!geminiConfigured) {
    environmentWarnings.push('GEMINI_API_KEY missing. AI text generation will fail until it is set.');
  }
  if (!bflConfigured) {
    environmentWarnings.push('BFL_API_KEY missing. Image generation will fail until it is set.');
  }
  if (scheme !== 'forked') {
    environmentWarnings.push(`App scheme is "${scheme}". Deep links (OAuth, reset-password) require the "forked" scheme.`);
  }
  const [connectionStatus, setConnectionStatus] = useState<{ success: boolean; message: string } | null>(null);
  const [connectionLoading, setConnectionLoading] = useState(false);
  const [schemaCheck, setSchemaCheck] = useState<DetailedSchemaCheck | null>(null);
  const [schemaCheckLoading, setSchemaCheckLoading] = useState(false);
  const [functionsCheck, setFunctionsCheck] = useState<QuotaFunctionsCheck | null>(null);
  const [functionsCheckLoading, setFunctionsCheckLoading] = useState(false);
  const [sessionSize, setSessionSize] = useState<number>(0);
  
  // Phase 3: Validation issues tracking
  const [validationIssues, setValidationIssues] = useState<Array<{
    timestamp: number;
    recipeId?: string;
    reasonCode?: string;
    errors: string[];
  }>>([]);

  // Notification testing state
  const [inAppNotificationLoading, setInAppNotificationLoading] = useState(false);
  const [pushNotificationLoading, setPushNotificationLoading] = useState(false);
  const [notificationTestError, setNotificationTestError] = useState<string | null>(null);

  useEffect(() => {
    // Load recent validation issues from telemetry buffer
    const loadValidationIssues = async () => {
      try {
        const telemetryBuffer = await AsyncStorage.getItem('telemetry_buffer');
        if (telemetryBuffer) {
          const events = JSON.parse(telemetryBuffer);
          const malformedEvents = events
            .filter((e: any) => e.event === 'malformed_recipe_displayed')
            .slice(-10) // Last 10 events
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
        const result = await checkQuotaFunctions(user?.id);
        setFunctionsCheck(result);
      } catch (error) {
        console.error('[Diagnostics] Functions check error:', error);
      } finally {
        setFunctionsCheckLoading(false);
      }
    };

    runFunctionsCheck();
  }, [user?.id]);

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

  // Calculate malformed count
  const malformedCount = savedRecipes.filter((r: any) => {
    const validation = validateRecipe(r);
    return !validation.valid;
  }).length;

  const handleNormalize = async () => {
    try {
      const result = await normalizeLocalRecipes();
      Alert.alert(
        'Normalization Complete',
        `Normalized: ${result.normalized}\nQuarantined: ${result.quarantined}\nTotal: ${result.total}`,
        [{ text: 'OK', onPress: refetch }]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to normalize recipes');
      console.error('[Diagnostics] Normalize error:', error);
    }
  };

  const handleMigrate = async () => {
    Alert.alert(
      'Migrate to Database',
      'This will sync all local pending recipes to the database. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Migrate',
          onPress: async () => {
            try {
              const result = await migrateLocalToDb();
              Alert.alert(
                'Migration Complete',
                `Migrated: ${result.migrated}\nFailed: ${result.failed}`,
                [{ text: 'OK', onPress: refetch }]
              );
            } catch (error) {
              Alert.alert('Error', 'Failed to migrate recipes');
              console.error('[Diagnostics] Migration error:', error);
            }
          },
        },
      ]
    );
  };

  const handleCleanup = async () => {
    if (!user?.id) {
      Alert.alert('Error', 'No user authenticated');
      return;
    }

    Alert.alert(
      'Cleanup Database',
      'This will DELETE ALL your recipes from the database. This cannot be undone!',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete All',
          style: 'destructive',
          onPress: async () => {
            try {
              const result = await cleanupUserRecipes(user.id);
              Alert.alert(
                'Cleanup Complete',
                `Deleted: ${result.deleted}\nErrors: ${result.errors.length}`,
                [{ text: 'OK', onPress: refetch }]
              );
            } catch (error) {
              Alert.alert('Error', 'Failed to cleanup recipes');
              console.error('[Diagnostics] Cleanup error:', error);
            }
          },
        },
      ]
    );
  };

  const handleResetMigrationGuard = async () => {
    Alert.alert(
      'Reset Migration Guard',
      'This will allow the migration process to run again. Use this after fixing validation or constraint issues.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          onPress: async () => {
            try {
              await AsyncStorage.removeItem(`migrated:${user?.id}`);
              Alert.alert('Success', 'Migration guard cleared. You can now retry migration.');
            } catch (error) {
              Alert.alert('Error', 'Failed to reset migration guard');
              console.error('[Diagnostics] Reset guard error:', error);
            }
          },
        },
      ]
    );
  };

  const handleClearSyncQueue = () => {
    Alert.alert(
      'Clear Sync Queue',
      `This will clear all ${syncQueue.length} pending sync entries. Failed recipe syncs will be discarded. Continue?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear Queue',
          style: 'destructive',
          onPress: () => {
            clearFailedSyncQueue();
            refetch();
            Alert.alert('Success', 'Sync queue has been cleared.');
          },
        },
      ]
    );
  };

  const handleResetQuota = async () => {
    Alert.alert(
      'Reset Quota State',
      'This will reset the Gemini quota state and clear any failure history. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          onPress: async () => {
            try {
              await resetQuotaState();
              await refreshQuota();
              Alert.alert('Success', 'Quota state has been reset.');
            } catch (error) {
              Alert.alert('Error', 'Failed to reset quota state');
              console.error('[Diagnostics] Reset quota error:', error);
            }
          },
        },
      ]
    );
  };

  const handleForceEnableImages = async () => {
    Alert.alert(
      'Force Enable Image Generation',
      'This will override any auto-disable state and enable image generation. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Enable',
          onPress: async () => {
            try {
              await forceEnableImageGeneration();
              await refreshQuota();
              Alert.alert('Success', 'Image generation has been force-enabled.');
            } catch (error) {
              Alert.alert('Error', 'Failed to force-enable images');
              console.error('[Diagnostics] Force enable error:', error);
            }
          },
        },
      ]
    );
  };


  const handleSyncQuotaFromBilling = async () => {
    try {
      await syncQuotaFromEntitlements('diagnostics');
      await refreshQuota();
      Alert.alert('Success', 'Local quota state synchronized with entitlements.');
    } catch (error) {
      console.error('[Diagnostics] Quota sync error:', error);
      Alert.alert('Error', 'Failed to synchronize quota state');
    }
  };

  const handleClearAllData = async () => {
    Alert.alert(
      'Clear All Local Data',
      'This will DELETE ALL local recipes, drafts, and app data from this device. This cannot be undone!\n\nThis includes:\n• All saved recipes\n• All draft recipes\n• Migration history\n• Sync queue\n• App preferences',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear Everything',
          style: 'destructive',
          onPress: async () => {
            try {
              // Clear all AsyncStorage keys related to recipes
              const keysToRemove = [
                'forked-recipe-storage',
                `migrated:${user?.id}`,
                'forked-auth-storage',
                'forked-notification-storage',
                'forked-social-storage'
              ];
              
              await AsyncStorage.multiRemove(keysToRemove);
              
              // Also clear any other potential keys
              const allKeys = await AsyncStorage.getAllKeys();
              const forkedKeys = allKeys.filter(key => key.startsWith('forked-') || key.includes('migrated:'));
              if (forkedKeys.length > 0) {
                await AsyncStorage.multiRemove(forkedKeys);
              }
              
              Alert.alert(
                'Data Cleared',
                'All local data has been cleared. The app will restart to apply changes.',
                [
                  { 
                    text: 'OK', 
                    onPress: () => {
                      // Force app restart by navigating to root
                      router.replace('/');
                    }
                  }
                ]
              );
            } catch (error) {
              Alert.alert('Error', 'Failed to clear local data');
              console.error('[Diagnostics] Clear data error:', error);
            }
          },
        },
      ]
    );
  };

  const handleTestInAppNotification = async () => {
    if (!user?.id) {
      Alert.alert('Error', 'You must be logged in to test notifications');
      return;
    }

    setInAppNotificationLoading(true);
    setNotificationTestError(null);

    try {
      // Step 1: Find xmevans10 user directly from database
      const { data: targetUserData, error: userError } = await supabase
        .from('users')
        .select('id, username, display_name')
        .eq('username', 'xmevans10')
        .single();

      if (userError || !targetUserData) {
        throw new Error(`Could not find user xmevans10: ${userError?.message || 'User not found'}`);
      }

      const targetUserId = targetUserData.id;

      // Don't test if trying to like own recipes (notification won't be created)
      if (targetUserId === user.id) {
        throw new Error('Cannot test notifications by liking your own recipes (no notification is created for your own content)');
      }

      // Step 2: Get one of their published recipes
      const { data: recipes, error: recipesError } = await supabase
        .from('recipes')
        .select('id, title')
        .eq('user_id', targetUserId)
        .eq('is_public', true)
        .order('created_at', { ascending: false })
        .limit(1);

      if (recipesError || !recipes || recipes.length === 0) {
        throw new Error(`xmevans10 has no published recipes: ${recipesError?.message || 'No recipes found'}`);
      }

      const recipeToLike = recipes[0];

      // Step 3: Delete any existing like first (to ensure we trigger a new notification)
      await supabase
        .from('likes')
        .delete()
        .eq('recipe_id', recipeToLike.id)
        .eq('user_id', user.id);

      // Small delay to ensure database consistency
      await new Promise(resolve => setTimeout(resolve, 100));

      // Step 4: Directly INSERT a like record - this will trigger the notification system
      const { error: likeError } = await supabase
        .from('likes')
        .insert([{
          recipe_id: recipeToLike.id,
          user_id: user.id,
        }]);

      if (likeError) {
        throw new Error(`Failed to insert like: ${likeError.message}`);
      }

      // Step 5: Manually create notification since we bypassed likeRecipe function
      const { error: notificationError } = await supabase.rpc('create_notification_for_like', {
        p_recipe_id: recipeToLike.id,
        p_actor_id: user.id,
        p_user_id: targetUserId,
      }).catch(() => {
        // If the RPC doesn't exist, manually insert notification
        return { error: 'RPC_NOT_FOUND' };
      });

      // If RPC failed or doesn't exist, manually create notification
      if (notificationError) {
        const { error: manualNotificationError } = await supabase
          .from('notifications')
          .insert([{
            user_id: targetUserId,
            type: 'like',
            actor_id: user.id,
            recipe_id: recipeToLike.id,
            is_read: false,
          }]);

        if (manualNotificationError) {
          console.warn('Could not create notification automatically:', manualNotificationError);
          // This is okay - the notification might already exist or be created by triggers
        }
      }

      Alert.alert(
        'Success',
        `Created a like on recipe "${recipeToLike.title}" by xmevans10. Check your notifications tab (as xmevans10) to see the in-app notification!`,
        [{ text: 'OK' }]
      );
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      setNotificationTestError(errorMessage);
      Alert.alert('Error', `Failed to test in-app notification: ${errorMessage}`);
      console.error('[Diagnostics] In-app notification test error:', error);
    } finally {
      setInAppNotificationLoading(false);
    }
  };

  const handleTestPushNotification = async () => {
    setPushNotificationLoading(true);
    setNotificationTestError(null);

    try {
      // Schedule a local notification that appears in 2 seconds
      const identifier = await scheduleLocalNotification(
        'Test Push Notification',
        'This is a test push notification from the diagnostics screen!',
        2
      );

      if (!identifier) {
        throw new Error('Failed to schedule notification. Make sure push notifications are enabled.');
      }

      Alert.alert(
        'Success',
        'Test push notification scheduled! It should appear in 2 seconds.',
        [{ text: 'OK' }]
      );
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      setNotificationTestError(errorMessage);
      Alert.alert('Error', `Failed to test push notification: ${errorMessage}`);
      console.error('[Diagnostics] Push notification test error:', error);
    } finally {
      setPushNotificationLoading(false);
    }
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
        {/* Environment Info */}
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
            <Text size="xs" style={{ color: geminiConfigured ? colors.text : colors.error }}>
              {maskedGeminiKey}
            </Text>
          </View>
          <View style={styles.statRow}>
            <Text size="xs" style={{ color: colors.textSecondary }}>BFL API Key</Text>
            <Text size="xs" style={{ color: bflConfigured ? colors.text : colors.error }}>
              {bflConfigured ? `${bflKey!.slice(0, 8)}…${bflKey!.slice(-4)}` : 'Not configured'}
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
            onPress={async () => {
              setConnectionLoading(true);
              try {
                const result = await testConnection();
                setConnectionStatus({ success: result.success, message: result.message });
              } catch (error) {
                setConnectionStatus({ success: false, message: String(error) });
              } finally {
                setConnectionLoading(false);
              }
            }}
            style={{ marginBottom: 12 }}
            disabled={connectionLoading}
          >
            {connectionLoading ? 'Testing…' : 'Re-run Connection Test'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onPress={() => {
              Alert.alert(
                'Environment Runbook',
                'See docs/runbooks/env-verification.md for full setup checks, including Metro cache clearing and Supabase key verification.'
              );
            }}
            style={{ marginBottom: 12 }}
          >
            Open Env Runbook Steps
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onPress={() => {
              Alert.alert(
                'Clear Metro Cache',
                '1) Stop Expo CLI\n2) Run `rm -rf node_modules/.cache/metro`\n3) Run `npx expo start --clear`\n\nSee docs/runbooks/metro-cache.md for details.'
              );
            }}
          >
            Metro Cache Instructions
          </Button>
        </Card>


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
                color: sessionSize > 1.5 ? colors.error : sessionSize > 1.0 ? colors.warning || '#FF9800' : colors.success 
              }}
            >
              {sessionSize > 0 ? `${sessionSize.toFixed(2)} KB` : 'N/A'}
            </Text>
          </View>
          
          {sessionSize > 1.5 && (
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
              color: malformedCount > 0 ? colors.error : colors.success 
            }}>
              {malformedCount}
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

        {/* Gemini Quota Status */}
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
                  onPress={handleResetQuota}
                  style={{ flex: 1 }}
                >
                  Reset State
                </Button>
                
                {!isAllowed && (
                  <Button 
                    variant="primary" 
                    size="sm"
                    onPress={handleForceEnableImages}
                    style={{ flex: 1 }}
                  >
                    Force Enable
                  </Button>
                )}
              </View>
            </>
          ) : (
            <Text size="sm" style={{ color: colors.textSecondary }}>No quota data available</Text>
          )}
        </Card>

        {/* Usage & Billing */}

        {/* Phase 3: Recipe Validation Issues */}
        <Card style={{ marginBottom: 20 }}>
          <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
            Recipe Validation Issues
          </Text>
          
          {validationIssues.length === 0 ? (
            <Text size="sm" style={{ color: colors.textSecondary, fontStyle: 'italic' }}>
              No validation issues detected recently
            </Text>
          ) : (
            <>
              <Text size="xs" style={{ color: colors.textSecondary, marginBottom: 12 }}>
                Last {validationIssues.length} recipe(s) with validation warnings:
              </Text>
              {validationIssues.map((issue, idx) => (
                <View 
                  key={idx} 
                  style={[
                    styles.warningBox, 
                    { 
                      borderColor: colors.warning, 
                      backgroundColor: `${colors.warning}10`,
                      marginBottom: 8,
                      padding: 10,
                    }
                  ]}
                >
                  <View style={styles.statRow}>
                    <Text size="xs" weight="semibold" style={{ color: colors.text }}>
                      {issue.reasonCode || 'validation_failed'}
                    </Text>
                    <Text size="xs" style={{ color: colors.textTertiary }}>
                      {new Date(issue.timestamp).toLocaleTimeString()}
                    </Text>
                  </View>
                  
                  {issue.recipeId && (
                    <Text size="xs" style={{ color: colors.textSecondary, marginTop: 4 }}>
                      Recipe: {issue.recipeId.slice(0, 8)}...
                    </Text>
                  )}
                  
                  {issue.errors && issue.errors.length > 0 && (
                    <Text size="xs" style={{ color: colors.textSecondary, marginTop: 4, fontStyle: 'italic' }}>
                      {issue.errors[0]}
                    </Text>
                  )}
                </View>
              ))}
            </>
          )}
        </Card>

        {/* Notification Testing */}
        <Card style={{ marginBottom: 20 }}>
          <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 16 }}>
            Notification Testing
          </Text>

          {notificationTestError && (
            <View style={[styles.warningBox, { borderColor: colors.error, marginBottom: 12 }]}>
              <Text size="xs" style={{ color: colors.error }}>
                {notificationTestError}
              </Text>
            </View>
          )}

          <Button
            variant="primary"
            size="md"
            onPress={handleTestInAppNotification}
            style={{ marginBottom: 12 }}
            disabled={inAppNotificationLoading || !user?.id}
          >
            {inAppNotificationLoading ? 'Testing...' : 'Test In-App Notification'}
          </Button>

          <Text size="xs" style={{ color: colors.textSecondary, marginBottom: 16 }}>
            Likes a recipe from @xmevans10 to trigger an in-app notification. Check the notifications tab after running.
          </Text>

          <Button
            variant="primary"
            size="md"
            onPress={handleTestPushNotification}
            style={{ marginBottom: 12 }}
            disabled={pushNotificationLoading}
          >
            {pushNotificationLoading ? 'Scheduling...' : 'Test Push Notification'}
          </Button>

          <Text size="xs" style={{ color: colors.textSecondary }}>
            Schedules a local push notification that appears in 2 seconds.
          </Text>
        </Card>

        {/* Actions */}
        <Card style={{ marginBottom: 20 }}>
          <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 16 }}>
            Actions
          </Text>
          
          <Button 
            variant="secondary" 
            size="md"
            onPress={handleNormalize}
            style={{ marginBottom: 12 }}
          >
            Normalize Local Recipes
          </Button>
          
          <Button 
            variant="primary" 
            size="md"
            onPress={handleMigrate}
            style={{ marginBottom: 12 }}
          >
            Migrate to Database
          </Button>
          
          <Button 
            variant="secondary" 
            size="md"
            onPress={handleResetMigrationGuard}
            style={{ marginBottom: 12 }}
          >
            🔄 Reset Migration Guard
          </Button>
          
          <Button 
            variant="secondary" 
            size="md"
            onPress={refetch}
            style={{ marginBottom: 12 }}
          >
            Refresh Counts
          </Button>
          
          <Button 
            variant="secondary" 
            size="md"
            onPress={handleClearSyncQueue}
            style={{ marginBottom: 12 }}
            disabled={syncQueue.length === 0}
          >
            🔄 Clear Sync Queue ({syncQueue.length})
          </Button>
          
          <View style={[styles.divider, { backgroundColor: colors.border, marginVertical: 16 }]} />
          
          <Button 
            variant="secondary" 
            size="md"
            onPress={handleCleanup}
            style={{ marginBottom: 12 }}
          >
            🗑️ Cleanup Database (Danger)
          </Button>
          
          <Button 
            variant="secondary" 
            size="md"
            onPress={handleClearAllData}
          >
            🧹 Clear All Local Data (Nuclear)
          </Button>
        </Card>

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
