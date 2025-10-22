#!/usr/bin/env ts-node

/**
 * Migration QA Script
 * Runs migration functions directly to test the repair
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRecipeStore } from '../stores/recipeStore';
import { useAuthStore } from '../stores/authStore';

async function runMigrationQA() {
  console.log('🚀 Starting Migration QA Test...\n');

  try {
    // Get current user
    const user = useAuthStore.getState().user;
    if (!user) {
      console.error('❌ No authenticated user found');
      return;
    }

    console.log(`👤 User: ${user.username} (${user.id})`);

    // Get current recipe store state
    const recipeStore = useRecipeStore.getState();
    const { savedRecipes, migrateLocalToDb } = recipeStore;

    console.log(`📊 Current local recipes: ${savedRecipes.length}`);

    // Check migration guard
    const migrationKey = `migrated:${user.id}`;
    const hasRunMigration = await AsyncStorage.getItem(migrationKey);
    console.log(`🔒 Migration guard status: ${hasRunMigration ? 'BLOCKED' : 'CLEAR'}`);

    if (hasRunMigration) {
      console.log('🔄 Resetting migration guard...');
      await AsyncStorage.removeItem(migrationKey);
      console.log('✅ Migration guard cleared');
    }

    // Run migration
    console.log('\n📦 Running migration...');
    const result = await migrateLocalToDb();
    
    console.log('\n📈 Migration Results:');
    console.log(`  ✅ Migrated: ${result.migrated}`);
    console.log(`  ❌ Failed: ${result.failed}`);

    // Check final state
    const finalState = useRecipeStore.getState();
    console.log(`\n📊 Final local recipes: ${finalState.savedRecipes.length}`);
    console.log(`📊 Quarantined recipes: ${finalState.quarantinedRecipes.length}`);

    // Test idempotency
    console.log('\n🔄 Testing idempotency (running migration again)...');
    const retryResult = await migrateLocalToDb();
    
    console.log('\n📈 Retry Results:');
    console.log(`  ✅ Migrated: ${retryResult.migrated}`);
    console.log(`  ❌ Failed: ${retryResult.failed}`);

    if (retryResult.migrated === 0) {
      console.log('✅ Idempotency test PASSED - no duplicates created');
    } else {
      console.log('❌ Idempotency test FAILED - duplicates were created');
    }

    console.log('\n🎉 Migration QA Complete!');

  } catch (error) {
    console.error('❌ Migration QA failed:', error);
  }
}

// Run if called directly
if (require.main === module) {
  runMigrationQA().catch(console.error);
}

export { runMigrationQA };
