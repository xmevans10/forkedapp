#!/usr/bin/env ts-node

/**
 * Bot Recipe Generator v2
 * Calls the Supabase Edge Function to simulate the actual user flow
 * This ensures proper validation, sanitization, and business logic
 */

import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';

// Load environment variables
console.log('🔧 Environment Setup Debug');
console.log('==========================');
console.log('Current working directory:', process.cwd());
console.log('Script directory (__dirname):', __dirname);

// Try multiple environment file locations
const envPaths = [
  path.resolve(__dirname, '../.env.local'),
  path.resolve(__dirname, '../.env'),
  path.resolve(process.cwd(), '.env.local'),
  path.resolve(process.cwd(), '.env'),
  '.env.local',
  '.env'
];

console.log('\n🔍 Checking for environment files:');
for (const envPath of envPaths) {
  const exists = fs.existsSync(envPath);
  console.log(`  ${envPath}: ${exists ? '✅ Found' : '❌ Not found'}`);
  if (exists) {
    console.log(`    File size: ${fs.statSync(envPath).size} bytes`);
  }
}

// Load environment variables
console.log('\n📁 Loading environment variables...');
let envLoaded = false;

for (const envPath of envPaths) {
  if (fs.existsSync(envPath)) {
    console.log(`📄 Loading from: ${envPath}`);
    const result = dotenv.config({ path: envPath });
    if (result.error) {
      console.error(`❌ Error loading ${envPath}:`, result.error);
    } else {
      console.log(`✅ Successfully loaded ${envPath}`);
      envLoaded = true;
      break;
    }
  }
}

if (!envLoaded) {
  console.warn('⚠️ No .env files found, using system environment variables only');
}

// Check required environment variables
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

console.log('\n🌍 Environment Variables:');
console.log(`  EXPO_PUBLIC_SUPABASE_URL: ${supabaseUrl ? `✅ Set (${supabaseUrl.length} chars)` : '❌ Not set'}`);
console.log(`  EXPO_PUBLIC_SUPABASE_ANON_KEY: ${supabaseAnonKey ? `✅ Set (${supabaseAnonKey.length} chars)` : '❌ Not set'}`);

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('❌ Missing required Supabase environment variables');
  process.exit(1);
}

console.log('✅ Successfully loaded environment variables');

async function generateBotRecipe() {
  console.log('\n🤖 Calling Supabase Edge Function to generate bot recipe...');

  // Call the deployed Supabase Edge Function
  const edgeFunctionUrl = `${supabaseUrl}/functions/v1/bot-recipe-poster`;

  console.log(`📡 Calling Edge Function: ${edgeFunctionUrl}`);

  try {
    const response = await fetch(edgeFunctionUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${supabaseAnonKey}`,
      },
      body: JSON.stringify({ bot_id: 'facbfa0d-60b0-43c2-8fb2-28d8192f5670' }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Edge Function failed: ${response.status} ${response.statusText}\n${errorText}`);
    }

    const result = await response.json();

    if (result.success) {
      console.log(`✅ Bot recipe created successfully: ${result.recipe_id}`);
      console.log(`📝 Title: ${result.title}`);
      console.log(`🌐 Public: true`);
      return result;
    } else {
      throw new Error(`Edge Function returned error: ${result.error || 'Unknown error'}`);
    }

  } catch (error) {
    console.error('❌ Edge Function call failed:', error);
    throw error;
  }
}

// Run the bot recipe generation
async function main() {
  console.log('\n🤖 Bot Recipe Generator v2');
  console.log('==========================\n');

  try {
    await generateBotRecipe();
    console.log('\n🎉 Bot recipe generation completed successfully!');
  } catch (error) {
    console.error('\n❌ Bot recipe generation failed:', error);
    process.exit(1);
  }
}

// Execute main function
main();
