#!/usr/bin/env ts-node

/**
 * Bot Recipe Generator
 * Generates and posts a recipe to the database using the same logic as the core app
 * Designed to run in GitHub Actions on a cron schedule
 */

import { createClient } from '@supabase/supabase-js';
import { GoogleGenerativeAI } from '@google/generative-ai';
import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';
import { BOT_RECIPE_PROMPTS, RECIPE_GENERATION_PROMPT } from '../constants/recipePrompts';

console.log('🔧 Environment Setup Debug');
console.log('==========================');
console.log('Current working directory:', process.cwd());
console.log('Script directory (__dirname):', __dirname);
console.log('Node version:', process.version);
console.log('Platform:', process.platform);
console.log('Command line args:', process.argv);
console.log('NODE_ENV:', process.env.NODE_ENV || 'not set');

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

// Load environment variables with detailed logging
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

// Also try loading from process.env directly (for GitHub Actions)
console.log('\n🌍 System environment variables available:');
const envVars = [
  'EXPO_PUBLIC_SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'BOT_USER_ID',
  'GEMINI_API_KEY',
  'BFL_API_KEY'
];

for (const varName of envVars) {
  const value = process.env[varName];
  console.log(`  ${varName}: ${value ? `✅ Set (${value.length} chars)` : '❌ Not set'}`);
}

// Check if we're running in GitHub Actions
const isGitHubActions = process.env.GITHUB_ACTIONS === 'true';
console.log(`\n🏗️ GitHub Actions: ${isGitHubActions ? '✅ Yes' : '❌ No'}`);
if (isGitHubActions) {
  console.log('  GITHUB_WORKSPACE:', process.env.GITHUB_WORKSPACE || 'not set');
  console.log('  GITHUB_ACTIONS:', process.env.GITHUB_ACTIONS);
}

// Initialize Supabase client
// Try multiple possible names for the Supabase URL
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  process.env.SUPABASE_PUBLIC_URL ||
  process.env.EXPO_PUBLIC_SUPABASE_URL;

const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const botUserId = process.env.BOT_USER_ID;

console.log('\n🔍 Supabase URL Detection');
console.log('==========================');
console.log('EXPO_PUBLIC_SUPABASE_URL:', process.env.EXPO_PUBLIC_SUPABASE_URL ? `✅ Set (${process.env.EXPO_PUBLIC_SUPABASE_URL.length} chars)` : '❌ Not set');
console.log('SUPABASE_URL:', process.env.SUPABASE_URL ? `✅ Set (${process.env.SUPABASE_URL.length} chars)` : '❌ Not set');
console.log('SUPABASE_PUBLIC_URL:', process.env.SUPABASE_PUBLIC_URL ? `✅ Set (${process.env.SUPABASE_PUBLIC_URL.length} chars)` : '❌ Not set');
console.log('Selected URL:', supabaseUrl ? `✅ Using (${supabaseUrl.length} chars)` : '❌ None found');

// Debug: Show all environment variables that might be related
console.log('\n🔍 All Environment Variables (filtered)');
console.log('==========================================');
const allEnvVars = Object.keys(process.env).sort();
const relevantVars = allEnvVars.filter(key =>
  key.includes('SUPABASE') ||
  key.includes('EXPO') ||
  key.includes('BOT') ||
  key.includes('GEMINI') ||
  key.includes('BFL') ||
  key.includes('GITHUB')
);

console.log('Relevant environment variables found:');
for (const key of relevantVars) {
  const value = process.env[key];
  console.log(`  ${key}: ${value ? `✅ Set (${value.length} chars)` : '❌ Not set'}`);
}

console.log('\n🔍 Environment Variable Validation');
console.log('===================================');

const missingVars = [];
if (!supabaseUrl) missingVars.push('EXPO_PUBLIC_SUPABASE_URL');
if (!supabaseServiceKey && !supabaseAnonKey) missingVars.push('SUPABASE_SERVICE_ROLE_KEY or EXPO_PUBLIC_SUPABASE_ANON_KEY');
if (!botUserId) missingVars.push('BOT_USER_ID');

if (missingVars.length > 0) {
  console.error('❌ Missing required environment variables:');
  console.error('  Missing variables:', missingVars.join(', '));
  console.error('\nDetailed status:');
  console.error(`  EXPO_PUBLIC_SUPABASE_URL: ${supabaseUrl ? `✅ Set (${supabaseUrl.length} chars)` : '❌ Not set'}`);
  console.error(`  SUPABASE_SERVICE_ROLE_KEY: ${supabaseServiceKey ? `✅ Set (${supabaseServiceKey.length} chars)` : '❌ Not set'}`);
  console.error(`  EXPO_PUBLIC_SUPABASE_ANON_KEY: ${supabaseAnonKey ? `✅ Set (${supabaseAnonKey.length} chars)` : '❌ Not set'}`);
  console.error(`  BOT_USER_ID: ${botUserId ? `✅ Set (${botUserId.length} chars)` : '❌ Not set'}`);

  console.error('\n🔧 Troubleshooting:');
  console.error('1. Check if .env.local file exists in project root');
  console.error('2. Verify environment variables are set in GitHub Actions secrets');
  console.error('3. Ensure variable names match exactly (case-sensitive)');
  console.error('4. Check if running in correct directory');

  process.exit(1);
}

console.log('✅ All required environment variables found');

console.log('\n🔗 Supabase Connection Test');
console.log('============================');
console.log('URL:', supabaseUrl);
console.log('Service Key (first 10 chars):', supabaseServiceKey ? supabaseServiceKey.substring(0, 10) + '...' : 'Not set');
console.log('Anon Key (first 10 chars):', supabaseAnonKey ? supabaseAnonKey.substring(0, 10) + '...' : 'Not set');

// Use service role key if available, otherwise fall back to anon key
const supabaseKey = supabaseServiceKey || supabaseAnonKey;
console.log('Using key type:', supabaseServiceKey ? 'Service Role' : 'Anon Key');

if (!supabaseKey) {
  console.error('❌ No Supabase key available (neither service role nor anon key)');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

// Initialize Gemini
console.log('\n🤖 Gemini API Setup');
console.log('==================');
const geminiApiKey = process.env.GEMINI_API_KEY;
console.log(`GEMINI_API_KEY: ${geminiApiKey ? `✅ Set (${geminiApiKey.length} chars)` : '❌ Not set'}`);

if (!geminiApiKey) {
  console.error('❌ Missing GEMINI_API_KEY environment variable');
  process.exit(1);
}

const genAI = new GoogleGenerativeAI(geminiApiKey);
const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });

interface GeneratedRecipe {
  title: string;
  description: string;
  caption?: string;
  ingredients: Array<{
    name: string;
    amount: string;
    unit?: string;
  }>;
  steps: string[];
  prepTime: number;
  cookTime: number;
  servings: number;
  style: string;
  dietaryTags: string[];
  difficulty: 'easy' | 'medium' | 'hard';
  imagePrompt: string;
  imageUrl?: string;
  prompt?: string;
  mealType?: string;
  spiceLevel?: string;
  courseType?: string;
  customTags?: string[];
}

/**
 * Get recent bot recipe combinations to avoid repetition
 */
async function getRecentBotCombinations(botId: string): Promise<string[]> {
  try {
    const { data, error } = await supabase
      .from('bot_generation_log')
      .select('prompt, style, dietary_tags')
      .eq('user_id', botId)
      .order('generated_at', { ascending: false })
      .limit(10);

    if (error) {
      console.warn('Failed to fetch recent combinations:', error);
      return [];
    }

    return (data || []).map(entry =>
      `${entry.prompt}|${entry.style}|${(entry.dietary_tags || []).join(',')}`
    );
  } catch (error) {
    console.warn('Error fetching recent combinations:', error);
    return [];
  }
}

import { getBotConfig } from '../constants/botConfig';

// ... imports

async function generateBotRecipe(): Promise<GeneratedRecipe> {
  console.log('🤖 Generating bot recipe...');

  if (!botUserId) {
    throw new Error('BOT_USER_ID is required');
  }

  // Get bot config
  const botConfig = getBotConfig(botUserId);

  let prompts: string[];
  let dietaryOptionsList: string[][];
  let style = 'professional'; // Default style

  if (botConfig) {
    console.log(`✅ Using configuration for bot: ${botConfig.displayName} (${botConfig.niche})`);
    prompts = botConfig.prompts;
    dietaryOptionsList = botConfig.dietaryOptions;
    style = botConfig.style || style;
  } else {
    console.warn(`⚠️ No specific config found for bot ${botUserId}, using generic prompts`);
    prompts = BOT_RECIPE_PROMPTS;
    // Default dietary options if not found
    dietaryOptionsList = Array(prompts.length).fill([]);
  }

  // Weighted randomization to avoid recently used combinations
  const recentCombinations = await getRecentBotCombinations(botUserId);
  const availableIndices = [];

  for (let i = 0; i < prompts.length; i++) {
    // Use empty array for dietary tags if not available at index
    const dietaryTags = dietaryOptionsList[i] || [];
    const combination = `${prompts[i]}|${style}|${dietaryTags.join(',')}`;
    const isRecent = recentCombinations.some(recent => recent === combination);

    if (!isRecent) {
      availableIndices.push(i);
    }
  }

  // If all combinations are recent, use all indices (fallback)
  const indicesToUse = availableIndices.length > 0 ? availableIndices : Array.from({ length: prompts.length }, (_, i) => i);

  const randomIndex = indicesToUse[Math.floor(Math.random() * indicesToUse.length)];
  const prompt = prompts[randomIndex];
  const dietaryTags = dietaryOptionsList[randomIndex] || [];

  console.log(`📝 Selected prompt: "${prompt}"`);
  console.log(`🎨 Style: ${style}`);
  console.log(`🥗 Dietary: ${dietaryTags.join(', ') || 'None'}`);

  // Use shared generation prompt from constants/recipePrompts.ts
  const generationPrompt = RECIPE_GENERATION_PROMPT
    .replace('{USER_PROMPT}', prompt)
    .replace('{STYLE}', style)
    .replace('{DIETARY_TAGS}', dietaryTags.join(', '));

  try {
    const result = await model.generateContent(generationPrompt);
    const response = await result.response;
    const generatedText = response.text();

    console.log('📄 Raw Gemini response received');

    // Parse the JSON response with robust extraction
    let recipe: GeneratedRecipe;
    try {
      // Try to extract JSON from the response
      let jsonText = generatedText.trim();

      // Remove markdown code blocks if present
      if (jsonText.startsWith('```json')) {
        jsonText = jsonText.replace(/^```json\s*/, '').replace(/\s*```$/, '');
      } else if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/^```\s*/, '').replace(/\s*```$/, '');
      }

      // Look for JSON object boundaries
      const jsonStart = jsonText.indexOf('{');
      const jsonEnd = jsonText.lastIndexOf('}');

      if (jsonStart !== -1 && jsonEnd !== -1 && jsonEnd > jsonStart) {
        jsonText = jsonText.substring(jsonStart, jsonEnd + 1);
      }

      console.log('🔍 Extracted JSON text for parsing');

      recipe = JSON.parse(jsonText);
    } catch (parseError) {
      console.error('❌ Failed to parse Gemini response:');
      console.error('Raw response:', generatedText);
      console.error('Parse error:', parseError);

      // Create a fallback recipe if parsing fails
      const fallbackRecipe: GeneratedRecipe = {
        title: `Generated ${style} Recipe`,
        description: `A delicious ${style} recipe perfect for any occasion`,
        ingredients: [
          { name: "Main protein", amount: "1 lb", unit: "lb" },
          { name: "Fresh vegetables", amount: "2 cups", unit: "cups" },
          { name: "Seasoning blend", amount: "1 tbsp", unit: "tbsp" },
          { name: "Cooking oil", amount: "2 tbsp", unit: "tbsp" }
        ],
        steps: [
          "Prepare all ingredients according to the recipe style",
          "Heat oil in a pan over medium heat",
          "Cook the main ingredients until properly done",
          "Add seasonings and adjust to taste",
          "Plate and serve immediately"
        ],
        prepTime: 15,
        cookTime: 30,
        servings: 4,
        style: style,
        dietaryTags: dietaryTags,
        difficulty: 'medium',
        imagePrompt: `Professional food photography: ${style} recipe with rustic wooden table background`,
        prompt: prompt
      };

      console.log('🔄 Using fallback recipe due to parsing error');
      return fallbackRecipe;
    }

    // Add the original prompt and ensure all required fields
    recipe.prompt = prompt;
    recipe.imagePrompt = recipe.imagePrompt || `Professional food photography: ${recipe.title}`;

    console.log(`✅ Generated recipe: "${recipe.title}"`);
    return recipe;

  } catch (error) {
    console.error('❌ Error generating recipe with Gemini:', error);
    throw error;
  }
}

async function generateRecipeImage(recipeTitle: string, style: string): Promise<string | null> {
  try {
    console.log('\n🎨 Image Generation Setup');
    console.log('==========================');
    const bflApiKey = process.env.BFL_API_KEY;
    console.log(`BFL_API_KEY: ${bflApiKey ? `✅ Set (${bflApiKey.length} chars)` : '❌ Not set'}`);

    if (!bflApiKey) {
      console.warn('⚠️ BFL_API_KEY not configured, skipping image generation');
      return null;
    }

    console.log('🎨 Generating recipe image...');

    const styleDescriptor = style ? ` (${style})` : '';
    const imagePrompt = `Professional food photography: ${recipeTitle}${styleDescriptor}

LAYOUT:
- View: 45-degree
- Background: Rustic wooden table with warm tones and natural grain
- Lighting: Natural window lighting with soft diffusion, creating gentle highlights and shadows
- Style: Photorealistic, appetizing, professional food photography aesthetic
- Shadows: Soft and dimensional, enhancing depth and texture
- Focus: Sharp focus on the dish with slight background blur
- Depth: Shallow depth of field emphasizing the main dish

DISH:
- Presentation: Artfully plated with attention to color, texture, and composition
- Plate: Appropriate dishware for the style (rustic, elegant, casual, or modern)
- Contents: ${recipeTitle} with visible key ingredients
- Arrangement: Thoughtfully composed to showcase the dish's best qualities
- Garnish: Fresh herbs or complementary garnish that enhances visual appeal
- Temperature: Steam or freshness indicators if appropriate

ENVIRONMENT:
- Surface: Rustic wooden table with warm tones and natural grain
- Props: Complementary ingredients, utensils, or serving pieces that tell the dish's story
- Aesthetic: Cozy, inviting, and homestyle. Evokes warmth and nostalgia.
- Action: Natural styling that suggests the dish is ready to be enjoyed

CAMERA:
- Framing: Close to medium shot emphasizing the dish while showing context
- Focus: Main dish in sharp focus with artistic bokeh in background

High-resolution, photorealistic, professional food photography quality, appetizing presentation, Instagram-worthy aesthetic.`;

    const response = await fetch('https://us1.bfl.ai/v1/flux-pro-1.1', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${bflApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt: imagePrompt,
        width: 1024,
        height: 1024,
        output_format: 'jpeg',
        prompt_upsampling: true,
        safety_tolerance: 2,
      })
    });

    if (!response.ok) {
      console.error('❌ BFL API error:', response.status, await response.text());
      return null;
    }

    const data = await response.json();
    const imageUrl = data.output?.[0] || null;

    if (imageUrl) {
      console.log('✅ Image generated successfully');
    } else {
      console.warn('⚠️ No image URL returned from BFL API');
    }

    return imageUrl;

  } catch (error) {
    console.error('❌ Image generation failed:', error);
    return null;
  }
}

async function main() {
  console.log('🤖 Bot Recipe Generator');
  console.log('======================\n');

  try {
    // Generate a random recipe
    const recipe = await generateBotRecipe();

    // Generate image
    const imageUrl = await generateRecipeImage(recipe.title, recipe.style);

    // Insert recipe into database
    console.log('💾 Inserting recipe into database...');

    const { data, error } = await supabase
      .from('recipes')
      .insert([{
        user_id: botUserId,
        title: recipe.title.slice(0, 200),
        description: recipe.description?.slice(0, 200) || null,
        caption: recipe.caption?.slice(0, 200) || null,
        prompt: recipe.prompt?.slice(0, 500) || null,
        image_url: imageUrl || null,
        ingredients: recipe.ingredients,
        steps: recipe.steps,
        style: recipe.style || null,
        dietary_tags: recipe.dietaryTags || [],
        prep_time: recipe.prepTime || null,
        cook_time: recipe.cookTime || null,
        servings: recipe.servings || null,
        is_public: true,
      }])
      .select()
      .single();

    if (error) {
      console.error('❌ Error inserting recipe:', error);
      throw error;
    }

    console.log(`✅ Bot recipe created successfully: ${data.id}`);
    console.log(`📝 Title: ${data.title}`);
    console.log(`🖼️ Image: ${imageUrl ? 'Generated' : 'Skipped'}`);
    console.log(`👤 User: ${botUserId}`);
    console.log(`🌐 Public: ${data.is_public}`);

    // Log generation to bot_generation_log for tracking
    try {
      await supabase
        .from('bot_generation_log')
        .insert([{
          recipe_title: data.title,
          prompt: recipe.prompt,
          style: recipe.style,
          dietary_tags: recipe.dietaryTags,
          recipe_id: data.id,
          user_id: botUserId
        }]);
      console.log('📊 Generation logged to bot_generation_log');
    } catch (logError) {
      console.warn('Failed to log generation:', logError);
    }

  } catch (error) {
    console.error('❌ Bot recipe generation failed:', error);
    process.exit(1);
  }
}

// Run the script
if (require.main === module) {
  main();
}
