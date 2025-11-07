import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, Button, Card } from '@components/base';
import { useTheme } from '@contexts';

interface MigrationToolsProps {
  syncQueueLength: number;
  onNormalize: () => Promise<void>;
  onMigrate: () => Promise<void>;
  onResetMigrationGuard: () => Promise<void>;
  onCleanup: () => Promise<void>;
  onClearAllData: () => Promise<void>;
  onClearSyncQueue: () => void;
  onRefresh: () => void;
}

export function MigrationTools({
  syncQueueLength,
  onNormalize,
  onMigrate,
  onResetMigrationGuard,
  onCleanup,
  onClearAllData,
  onClearSyncQueue,
  onRefresh,
}: MigrationToolsProps) {
  const { colors } = useTheme();

  return (
    <Card style={{ marginBottom: 20 }}>
      <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 16 }}>
        Actions
      </Text>
      
      <Button 
        variant="secondary" 
        size="md"
        onPress={onNormalize}
        style={{ marginBottom: 12 }}
      >
        Normalize Local Recipes
      </Button>
      
      <Button 
        variant="primary" 
        size="md"
        onPress={onMigrate}
        style={{ marginBottom: 12 }}
      >
        Migrate to Database
      </Button>
      
      <Button 
        variant="secondary" 
        size="md"
        onPress={onResetMigrationGuard}
        style={{ marginBottom: 12 }}
      >
        🔄 Reset Migration Guard
      </Button>
      
      <Button 
        variant="secondary" 
        size="md"
        onPress={onRefresh}
        style={{ marginBottom: 12 }}
      >
        Refresh Counts
      </Button>
      
      <Button 
        variant="secondary" 
        size="md"
        onPress={onClearSyncQueue}
        style={{ marginBottom: 12 }}
        disabled={syncQueueLength === 0}
      >
        🔄 Clear Sync Queue ({syncQueueLength})
      </Button>
      
      <View style={[styles.divider, { backgroundColor: colors.border, marginVertical: 16 }]} />
      
      <Button 
        variant="secondary" 
        size="md"
        onPress={onCleanup}
        style={{ marginBottom: 12 }}
      >
        🗑️ Cleanup Database (Danger)
      </Button>
      
      <Button 
        variant="secondary" 
        size="md"
        onPress={onClearAllData}
      >
        🧹 Clear All Local Data (Nuclear)
      </Button>
    </Card>
  );
}

const styles = StyleSheet.create({
  divider: {
    height: 1,
  },
});





