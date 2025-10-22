/**
 * Test Migration Functions
 * Can be imported and run in the React Native app
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

export async function testMigration() {
  console.log('🚀 Starting Migration Test...\n');

  try {
    // Import stores
    const { useRecipeStore } = await import('../stores/recipeStore');
    const { useAuthStore } = await import('../stores/authStore');

    // Get current user
    const user = useAuthStore.getState().user;
    if (!user) {
      console.error('❌ No authenticated user found');
      return { success: false, error: 'No user' };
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

    const idempotencyPassed = retryResult.migrated === 0;
    if (idempotencyPassed) {
      console.log('✅ Idempotency test PASSED - no duplicates created');
    } else {
      console.log('❌ Idempotency test FAILED - duplicates were created');
    }

    console.log('\n🎉 Migration Test Complete!');

    return {
      success: true,
      results: {
        firstRun: result,
        retryRun: retryResult,
        idempotencyPassed,
        finalLocalCount: finalState.savedRecipes.length,
        quarantinedCount: finalState.quarantinedRecipes.length
      }
    };

  } catch (error) {
    console.error('❌ Migration test failed:', error);
    return { success: false, error: error.message };
  }
}

// Make it available globally for testing
if (typeof global !== 'undefined') {
  (global as any).testMigration = testMigration;
}
