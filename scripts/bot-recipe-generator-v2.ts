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
  console.log('\n🤖 Calling local API server to generate bot recipe...');
  
  // Use the same prompt structure as the original bot
  const prompts = [
    "Create a fusion dinner recipe that serves 4 people. Make it mild spice level and suitable as a main. Dietary considerations: keto, paleo, dairy-free. Make it creative, delicious, and shareable on social media.",
    "Create a comfort food recipe that serves 6 people. Make it easy difficulty and suitable as a main. Dietary considerations: vegetarian, gluten-free. Make it hearty, satisfying, and perfect for a family dinner.",
    "Create a healthy lunch recipe that serves 2 people. Make it medium difficulty and suitable as a main. Dietary considerations: low-carb, high-protein. Make it nutritious, flavorful, and perfect for meal prep.",
    "Create a street snack recipe that serves 3 people. Make it easy difficulty and suitable as an appetizer. Dietary considerations: vegan, nut-free. Make it crispy, flavorful, and perfect for sharing.",
    "Create a fine dinner recipe that serves 4 people. Make it medium difficulty and suitable as a main. Dietary considerations: pescatarian, low-sodium. Make it elegant, sophisticated, and restaurant-quality."
  ];

  const styles = ['comfort', 'fusion', 'healthy', 'street', 'fine'];
  const dietaryOptions = [
    ['keto', 'paleo', 'dairy-free'],
    ['vegetarian', 'gluten-free'],
    ['low-carb', 'high-protein'],
    ['vegan', 'nut-free'],
    ['pescatarian', 'low-sodium']
  ];

  const randomIndex = Math.floor(Math.random() * prompts.length);
  const prompt = prompts[randomIndex];
  const style = styles[randomIndex];
  const dietaryTags = dietaryOptions[randomIndex];

  console.log(`📝 Selected prompt: ${style} style with ${dietaryTags.join(', ')} dietary restrictions`);

  // Call the local API server
  const apiUrl = 'http://localhost:3001/generate-recipe';
  
  console.log(`📡 Calling API: ${apiUrl}`);
  
  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt,
        style,
        dietaryTags,
        servings: 4
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`API call failed: ${response.status} ${response.statusText}\n${errorText}`);
    }

    const result = await response.json();
    
    if (result.success) {
      console.log(`✅ Bot recipe created successfully: ${result.recipe_id}`);
      console.log(`📝 Title: ${result.title}`);
      console.log(`🖼️ Image: ${result.image_url ? 'Generated' : 'Skipped'}`);
      console.log(`🌐 Public: true`);
      return result;
    } else {
      throw new Error(`API returned error: ${result.error || 'Unknown error'}`);
    }
    
  } catch (error) {
    console.error('❌ API call failed:', error);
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
