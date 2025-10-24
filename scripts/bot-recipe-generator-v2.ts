#!/usr/bin/env ts-node

/**
 * Bot Recipe Generator v2
 * Uses the same services as normal users instead of manual database insertion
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
const botUserId = process.env.BOT_USER_ID;
const geminiApiKey = process.env.GEMINI_API_KEY;
const bflApiKey = process.env.BFL_API_KEY;

console.log('\n🌍 Environment Variables:');
console.log(`  BOT_USER_ID: ${botUserId ? `✅ Set (${botUserId.length} chars)` : '❌ Not set'}`);
console.log(`  GEMINI_API_KEY: ${geminiApiKey ? `✅ Set (${geminiApiKey.length} chars)` : '❌ Not set'}`);
console.log(`  BFL_API_KEY: ${bflApiKey ? `✅ Set (${bflApiKey.length} chars)` : '❌ Not set'}`);

if (!botUserId || !geminiApiKey) {
  console.error('❌ Missing required environment variables');
  process.exit(1);
}

// Import the same services that normal users use
console.log('\n📦 Importing user services...');
try {
  const { generateRecipeWithQuotaCheck } = require('../services/recipeGeneration');
  const { generateRecipeImageWithQuotaCheck } = require('../services/recipeGeneration');
  const { createRecipe } = require('../services/recipes');
  
  console.log('✅ Successfully imported user services');

  async function generateBotRecipe() {
    console.log('\n🤖 Generating bot recipe using user services...');
    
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

    // Use the same generation options as normal users
    const options = {
      prompt,
      style,
      dietaryTags,
      servings: 4
    };

    // Step 1: Generate recipe using the same service as users
    console.log('🔮 Generating recipe with quota check...');
    const recipe = await generateRecipeWithQuotaCheck(botUserId, options);
    console.log(`✅ Generated recipe: "${recipe.title}"`);

    // Step 2: Generate image using the same service as users
    console.log('🎨 Generating recipe image with quota check...');
    const imageResult = await generateRecipeImageWithQuotaCheck(botUserId, recipe);
    
    let imageUrl = '';
    if (imageResult.success && imageResult.imageUrl) {
      imageUrl = imageResult.imageUrl;
      console.log('✅ Image generated successfully');
    } else {
      console.log('⚠️ Image generation skipped:', imageResult.reason || 'No image available');
    }

    // Step 3: Save recipe using the same service as users
    console.log('💾 Saving recipe to database...');
    const recipeData = {
      user_id: botUserId,
      title: recipe.title.slice(0, 200),
      description: recipe.description?.slice(0, 500) || null,
      caption: recipe.caption?.slice(0, 200) || null,
      prompt: recipe.prompt?.slice(0, 500) || prompt,
      image_url: imageUrl || null,
      ingredients: recipe.ingredients,
      steps: recipe.steps,
      style: recipe.style || style,
      dietary_tags: recipe.dietaryTags || dietaryTags,
      prep_time: recipe.prepTime || null,
      cook_time: recipe.cookTime || null,
      servings: recipe.servings || 4,
      is_public: true, // Bot recipes are public
    };

    const savedRecipe = await createRecipe(recipeData);
    
    if (savedRecipe) {
      console.log(`✅ Bot recipe created successfully: ${savedRecipe.id}`);
      console.log(`📝 Title: ${savedRecipe.title}`);
      console.log(`🖼️ Image: ${imageUrl ? 'Generated' : 'Skipped'}`);
      console.log(`👤 User: ${botUserId}`);
      console.log(`🌐 Public: ${savedRecipe.is_public}`);
    } else {
      throw new Error('Failed to save recipe to database');
    }

    return savedRecipe;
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

} catch (importError) {
  console.error('❌ Failed to import user services:', importError);
  console.error('Make sure you\'re running from the project root directory');
  process.exit(1);
}
