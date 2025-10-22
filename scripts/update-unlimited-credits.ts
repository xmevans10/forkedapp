/**
 * Update user entitlements to unlimited credits
 * Usage: npx tsx scripts/update-unlimited-credits.ts
 */

import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '..', '.env.local') });

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing environment variables:');
  console.error('   EXPO_PUBLIC_SUPABASE_URL:', !!supabaseUrl);
  console.error('   SUPABASE_SERVICE_ROLE_KEY:', !!supabaseServiceKey);
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

const TARGET_USER_ID = 'cf5db65e-73ed-4d04-a6de-b2ff879ff1d5';

async function updateUnlimitedCredits() {
  console.log('🔧 Updating user entitlements to unlimited...');
  console.log(`   User ID: ${TARGET_USER_ID}`);

  // Check if entitlement exists
  const { data: existing, error: checkError } = await supabase
    .from('user_entitlements')
    .select('*')
    .eq('user_id', TARGET_USER_ID)
    .single();

  if (checkError && checkError.code !== 'PGRST116') {
    console.error('❌ Error checking existing entitlement:', checkError);
    process.exit(1);
  }

  const now = new Date();
  const oneYearFromNow = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

  const entitlementData = {
    user_id: TARGET_USER_ID,
    tier: 'unlimited_dev',
    recipes_quota: 999999,
    images_quota: 999999,
    recipes_used: 0,
    images_used: 0,
    period_start: now.toISOString(),
    period_end: oneYearFromNow.toISOString(),
  };

  if (existing) {
    // Update existing
    console.log('   Found existing entitlement, updating...');
    const { data, error } = await supabase
      .from('user_entitlements')
      .update(entitlementData)
      .eq('user_id', TARGET_USER_ID)
      .select()
      .single();

    if (error) {
      console.error('❌ Error updating entitlement:', error);
      process.exit(1);
    }

    console.log('✅ Successfully updated entitlement to unlimited!');
    console.log('   Tier:', data.tier);
    console.log('   Recipes Quota:', data.recipes_quota);
    console.log('   Images Quota:', data.images_quota);
    console.log('   Period End:', new Date(data.period_end).toLocaleDateString());
  } else {
    // Insert new
    console.log('   No existing entitlement, creating new...');
    const { data, error } = await supabase
      .from('user_entitlements')
      .insert(entitlementData)
      .select()
      .single();

    if (error) {
      console.error('❌ Error creating entitlement:', error);
      process.exit(1);
    }

    console.log('✅ Successfully created unlimited entitlement!');
    console.log('   Tier:', data.tier);
    console.log('   Recipes Quota:', data.recipes_quota);
    console.log('   Images Quota:', data.images_quota);
    console.log('   Period End:', new Date(data.period_end).toLocaleDateString());
  }

  // Also reset usage logs for clean slate
  console.log('\n🧹 Resetting usage counts...');
  const periodStart = now.toISOString().split('T')[0] + 'T00:00:00+00:00';
  
  const { error: usageError } = await supabase
    .from('usage_logs')
    .delete()
    .eq('user_id', TARGET_USER_ID)
    .gte('created_at', periodStart);

  if (usageError) {
    console.warn('⚠️  Warning: Could not reset usage logs:', usageError.message);
  } else {
    console.log('✅ Usage logs reset for current period');
  }
}

updateUnlimitedCredits()
  .then(() => {
    console.log('\n✨ All done! User now has unlimited credits.');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });



