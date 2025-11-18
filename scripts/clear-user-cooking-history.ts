/**
 * Script to clear cooking history and reviews for a specific user
 * Usage: npx ts-node scripts/clear-user-cooking-history.ts <username>
 */

import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import { resolve } from 'path';

// Load environment variables
dotenv.config({ path: resolve(__dirname, '../.env.local') });
dotenv.config({ path: resolve(__dirname, '../.env') });

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ Missing required environment variables:');
  console.error('   EXPO_PUBLIC_SUPABASE_URL or SUPABASE_URL');
  console.error('   SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

async function clearUserCookingHistory(username: string) {
  try {
    console.log(`🔍 Finding user: ${username}...`);

    // Get user by username
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, username, display_name')
      .eq('username', username)
      .single();

    if (userError || !user) {
      console.error(`❌ User not found: ${username}`);
      console.error('Error:', userError?.message);
      process.exit(1);
    }

    console.log(`✅ Found user: ${user.display_name || user.username} (${user.id})`);

    // Delete recipe_completion_events
    console.log('\n🗑️  Deleting recipe_completion_events...');
    const { data: completionEvents, error: completionError } = await supabase
      .from('recipe_completion_events')
      .delete()
      .eq('user_id', user.id)
      .select();

    if (completionError) {
      console.error('❌ Error deleting completion events:', completionError.message);
    } else {
      const deletedCount = completionEvents?.length || 0;
      console.log(`✅ Deleted ${deletedCount} recipe_completion_events`);
    }

    // Delete reviews
    console.log('\n🗑️  Deleting reviews...');
    const { data: reviews, error: reviewsError } = await supabase
      .from('reviews')
      .delete()
      .eq('user_id', user.id)
      .select();

    if (reviewsError) {
      console.error('❌ Error deleting reviews:', reviewsError.message);
    } else {
      const deletedCount = reviews?.length || 0;
      console.log(`✅ Deleted ${deletedCount} reviews`);
    }

    console.log('\n✅ Cooking history and reviews cleared successfully!');
  } catch (error) {
    console.error('❌ Unexpected error:', error);
    process.exit(1);
  }
}

// Get username from command line args
const username = process.argv[2];

if (!username) {
  console.error('❌ Usage: npx ts-node scripts/clear-user-cooking-history.ts <username>');
  console.error('   Example: npx ts-node scripts/clear-user-cooking-history.ts xmevans10');
  process.exit(1);
}

clearUserCookingHistory(username);

