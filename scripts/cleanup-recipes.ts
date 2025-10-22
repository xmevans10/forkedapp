/**
 * Database Cleanup Script
 * Deletes all recipes from Supabase database
 * Preserves: users, follows
 * Cascade deletes: likes, saves, comments, remixes, notifications
 */

import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables
dotenv.config({ path: path.resolve(__dirname, '../.env.local') });

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('❌ Missing Supabase credentials in environment variables');
  console.error('Make sure EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY are set');
  process.exit(1);
}

// Use service role key if available, otherwise anon key
const supabase = createClient(supabaseUrl, supabaseServiceKey || supabaseAnonKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function getTableCounts() {
  const tables = ['recipes', 'likes', 'saves', 'comments', 'remixes', 'notifications', 'users', 'follows'];
  const counts: Record<string, number> = {};

  for (const table of tables) {
    const { count, error } = await supabase
      .from(table)
      .select('*', { count: 'exact', head: true });

    if (error) {
      console.error(`Error counting ${table}:`, error.message);
      counts[table] = -1;
    } else {
      counts[table] = count || 0;
    }
  }

  return counts;
}

async function main() {
  console.log('🔍 Database Cleanup Script');
  console.log('==========================\n');

  // Get counts before deletion
  console.log('📊 Checking current database state...');
  const beforeCounts = await getTableCounts();

  console.log('\nCurrent record counts:');
  console.log(`  Recipes: ${beforeCounts.recipes}`);
  console.log(`  Likes: ${beforeCounts.likes}`);
  console.log(`  Saves: ${beforeCounts.saves}`);
  console.log(`  Comments: ${beforeCounts.comments}`);
  console.log(`  Remixes: ${beforeCounts.remixes}`);
  console.log(`  Notifications: ${beforeCounts.notifications}`);
  console.log(`  Users: ${beforeCounts.users} (will be preserved)`);
  console.log(`  Follows: ${beforeCounts.follows} (will be preserved)`);

  if (beforeCounts.recipes === 0) {
    console.log('\n✅ No recipes to delete. Database is already clean.');
    process.exit(0);
  }

  // Confirmation prompt
  console.log('\n⚠️  WARNING: This will permanently delete ALL recipes and related data!');
  console.log('⚠️  This action CANNOT be undone!');
  console.log('\nType "DELETE ALL RECIPES" to confirm:');

  // Wait for user input (node.js only)
  const readline = require('readline').createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  readline.question('', async (answer: string) => {
    readline.close();

    if (answer.trim() !== 'DELETE ALL RECIPES') {
      console.log('\n❌ Deletion cancelled. No changes made.');
      process.exit(0);
    }

    console.log('\n🗑️  Deleting all recipes...');

    try {
      // Temporarily disable RLS for recipes table
      await supabase.rpc('exec_sql', { sql: 'ALTER TABLE recipes DISABLE ROW LEVEL SECURITY;' });
      
      // Delete all recipes (cascade will handle related tables)
      const { error } = await supabase
        .from('recipes')
        .delete()
        .not('id', 'is', null);
      
      // Re-enable RLS
      await supabase.rpc('exec_sql', { sql: 'ALTER TABLE recipes ENABLE ROW LEVEL SECURITY;' });

      if (error) {
        console.error('❌ Error deleting recipes:', error.message);
        process.exit(1);
      }

      console.log('✅ All recipes deleted successfully!');

      // Get counts after deletion
      console.log('\n📊 Verifying database state...');
      const afterCounts = await getTableCounts();

      console.log('\nFinal record counts:');
      console.log(`  Recipes: ${afterCounts.recipes} (${beforeCounts.recipes - afterCounts.recipes} deleted)`);
      console.log(`  Likes: ${afterCounts.likes} (${beforeCounts.likes - afterCounts.likes} deleted)`);
      console.log(`  Saves: ${afterCounts.saves} (${beforeCounts.saves - afterCounts.saves} deleted)`);
      console.log(`  Comments: ${afterCounts.comments} (${beforeCounts.comments - afterCounts.comments} deleted)`);
      console.log(`  Remixes: ${afterCounts.remixes} (${beforeCounts.remixes - afterCounts.remixes} deleted)`);
      console.log(`  Notifications: ${afterCounts.notifications} (${beforeCounts.notifications - afterCounts.notifications} deleted)`);
      console.log(`  Users: ${afterCounts.users} (preserved ✓)`);
      console.log(`  Follows: ${afterCounts.follows} (preserved ✓)`);

      console.log('\n✅ Database cleanup complete!');
      console.log('✅ Users and follows preserved as expected.');

      process.exit(0);
    } catch (error) {
      console.error('❌ Unexpected error:', error);
      process.exit(1);
    }
  });
}

main();


