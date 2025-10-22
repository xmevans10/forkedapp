// Simple console test for migration
// Copy and paste this into the React Native debugger console

(async function testMigration() {
  try {
    console.log('🚀 Starting Migration Test...');
    
    // Get the stores
    const { useRecipeStore } = require('../stores/recipeStore');
    const { useAuthStore } = require('../stores/authStore');
    const AsyncStorage = require('@react-native-async-storage/async-storage').default;
    
    // Get current user
    const user = useAuthStore.getState().user;
    if (!user) {
      console.error('❌ No authenticated user found');
      return;
    }
    
    console.log(`👤 User: ${user.username} (${user.id})`);
    
    // Get current state
    const recipeStore = useRecipeStore.getState();
    console.log(`📊 Current local recipes: ${recipeStore.savedRecipes.length}`);
    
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
    console.log('📦 Running migration...');
    const result = await recipeStore.migrateLocalToDb();
    
    console.log('📈 Migration Results:');
    console.log(`  ✅ Migrated: ${result.migrated}`);
    console.log(`  ❌ Failed: ${result.failed}`);
    
    // Check final state
    const finalState = useRecipeStore.getState();
    console.log(`📊 Final local recipes: ${finalState.savedRecipes.length}`);
    console.log(`📊 Quarantined recipes: ${finalState.quarantinedRecipes.length}`);
    
    // Test idempotency
    console.log('🔄 Testing idempotency...');
    const retryResult = await finalState.migrateLocalToDb();
    
    console.log('📈 Retry Results:');
    console.log(`  ✅ Migrated: ${retryResult.migrated}`);
    console.log(`  ❌ Failed: ${retryResult.failed}`);
    
    if (retryResult.migrated === 0) {
      console.log('✅ Idempotency test PASSED');
    } else {
      console.log('❌ Idempotency test FAILED');
    }
    
    console.log('🎉 Migration Test Complete!');
    
  } catch (error) {
    console.error('❌ Migration test failed:', error);
  }
})();
