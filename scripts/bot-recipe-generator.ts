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
async function getRecentBotCombinations(): Promise<string[]> {
  try {
    const { data, error } = await supabase
      .from('bot_generation_log')
      .select('prompt, style, dietary_tags')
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

async function generateBotRecipe(): Promise<GeneratedRecipe> {
  console.log('🤖 Generating bot recipe...');

  // Expanded prompt variety for diverse recipe generation
  const prompts = [
    "Create a fusion dinner recipe that serves 4 people. Make it mild spice level and suitable as a main. Dietary considerations: keto, paleo, dairy-free. Make it creative, delicious, and shareable on social media.",
    "Create a comfort food recipe that serves 6 people. Make it easy difficulty and suitable as a main. Dietary considerations: vegetarian, gluten-free. Make it hearty, satisfying, and perfect for a family dinner.",
    "Create a healthy lunch recipe that serves 2 people. Make it medium difficulty and suitable as a main. Dietary considerations: low-carb, high-protein. Make it nutritious, flavorful, and perfect for meal prep.",
    "Create a street snack recipe that serves 3 people. Make it easy difficulty and suitable as an appetizer. Dietary considerations: vegan, nut-free. Make it crispy, flavorful, and perfect for sharing.",
    "Create a fine dinner recipe that serves 4 people. Make it medium difficulty and suitable as a main. Dietary considerations: pescatarian, low-sodium. Make it elegant, sophisticated, and restaurant-quality.",
    "Create a weekend brunch recipe that serves 4 people. Make it easy difficulty and suitable as a main. Dietary considerations: vegetarian, gluten-free. Make it indulgent, satisfying, and perfect for lazy weekend mornings.",
    "Create a quick weeknight meal that serves 4 people. Make it easy difficulty and suitable as a main. Dietary considerations: omnivore, no restrictions. Make it fast, flavorful, and perfect for busy families.",
    "Create a holiday feast recipe that serves 8 people. Make it medium difficulty and suitable as a main. Dietary considerations: omnivore, no restrictions. Make it impressive, celebratory, and perfect for special occasions.",
    "Create a BBQ and grilling recipe that serves 6 people. Make it easy difficulty and suitable as a main. Dietary considerations: omnivore, no restrictions. Make it smoky, charred, and perfect for outdoor cooking.",
    "Create a Mediterranean recipe that serves 4 people. Make it easy difficulty and suitable as a main. Dietary considerations: mediterranean diet, olive oil. Make it fresh, healthy, and bursting with Mediterranean flavors.",
    "Create an Asian fusion recipe that serves 4 people. Make it medium difficulty and suitable as a main. Dietary considerations: asian-inspired, umami-rich. Make it bold, aromatic, and perfect for adventurous eaters.",
    "Create a Latin American recipe that serves 4 people. Make it medium difficulty and suitable as a main. Dietary considerations: latin flavors, spicy. Make it vibrant, colorful, and full of authentic Latin American taste.",
    "Create a baked goods recipe that serves 8 people. Make it medium difficulty and suitable as a dessert. Dietary considerations: vegetarian, gluten-free. Make it sweet, indulgent, and perfect for sharing.",
    "Create a smoothie bowl recipe that serves 2 people. Make it easy difficulty and suitable as breakfast. Dietary considerations: vegan, superfoods. Make it colorful, nutritious, and Instagram-worthy.",
    "Create a soup and stew recipe that serves 6 people. Make it easy difficulty and suitable as a main. Dietary considerations: comfort food, warming. Make it hearty, comforting, and perfect for cold weather.",
    "Create a pasta dish recipe that serves 4 people. Make it easy difficulty and suitable as a main. Dietary considerations: italian-inspired, carb-friendly. Make it creamy, satisfying, and perfect for pasta lovers.",
    "Create a one-pot meal recipe that serves 4 people. Make it easy difficulty and suitable as a main. Dietary considerations: convenient, minimal cleanup. Make it simple, flavorful, and perfect for busy cooks.",
    "Create a meal prep recipe that serves 6 people. Make it easy difficulty and suitable as a main. Dietary considerations: make-ahead, freezer-friendly. Make it practical, nutritious, and perfect for weekly planning.",
    "Create a kids-friendly recipe that serves 4 people. Make it easy difficulty and suitable as a main. Dietary considerations: kid-approved, fun presentation. Make it simple, colorful, and perfect for picky eaters.",
    "Create a date night recipe that serves 2 people. Make it medium difficulty and suitable as a main. Dietary considerations: romantic, impressive. Make it elegant, delicious, and perfect for special evenings."
  ];

  const styles = ['comfort', 'fusion', 'healthy', 'street', 'fine', 'mediterranean', 'asian', 'latin', 'italian', 'french', 'bbq', 'baked', 'raw', 'soup', 'pasta', 'one-pot'];
  const dietaryOptions = [
    ['keto', 'paleo', 'dairy-free'],
    ['vegetarian', 'gluten-free'],
    ['low-carb', 'high-protein'],
    ['vegan', 'nut-free'],
    ['pescatarian', 'low-sodium'],
    ['keto', 'dairy-free'],
    ['paleo', 'whole30'],
    ['vegetarian', 'soy-free'],
    ['vegan', 'gluten-free'],
    ['omnivore', 'no-restrictions'],
    ['mediterranean-diet', 'olive-oil'],
    ['asian-inspired', 'umami-rich'],
    ['latin-flavors', 'spicy'],
    ['italian-inspired', 'herbs'],
    ['french-cuisine', 'elegant'],
    ['bbq-style', 'smoky'],
    ['baked-goods', 'sweet'],
    ['raw-food', 'fresh'],
    ['soup-stew', 'comfort'],
    ['pasta-dish', 'creamy']
  ];

  // Weighted randomization to avoid recently used combinations
  const recentCombinations = await getRecentBotCombinations();
  const availableIndices = [];
  
  for (let i = 0; i < prompts.length; i++) {
    const combination = `${prompts[i]}|${styles[i]}|${dietaryOptions[i].join(',')}`;
    const isRecent = recentCombinations.some(recent => recent === combination);
    
    if (!isRecent) {
      availableIndices.push(i);
    }
  }
  
  // If all combinations are recent, use all indices (fallback)
  const indicesToUse = availableIndices.length > 0 ? availableIndices : Array.from({length: prompts.length}, (_, i) => i);
  
  const randomIndex = indicesToUse[Math.floor(Math.random() * indicesToUse.length)];
  const prompt = prompts[randomIndex];
  const style = styles[randomIndex];
  const dietaryTags = dietaryOptions[randomIndex];

  console.log(`📝 Selected prompt: ${style} style with ${dietaryTags.join(', ')} dietary restrictions`);

  const generationPrompt = `You are a professional chef and recipe developer. Generate a complete recipe based on the user's request.

CRITICAL: You must return ONLY valid JSON. No markdown, no code blocks, no explanations. Just the raw JSON object.

{
  "title": "Recipe Title",
  "description": "Brief description of the dish",
  "ingredients": [
    {"name": "ingredient name", "amount": "1 cup", "unit": "cup"},
    {"name": "another ingredient", "amount": "2", "unit": "tbsp"}
  ],
  "steps": [
    "First cooking step",
    "Second cooking step",
    "Final step"
  ],
  "prepTime": 15,
  "cookTime": 30,
  "servings": 4,
  "style": "style name",
  "dietaryTags": ["tag1", "tag2"],
  "difficulty": "medium",
  "imagePrompt": "Detailed prompt for food photography"
}

User Request: ${prompt}
Style: ${style}
Dietary Restrictions: ${dietaryTags.join(', ')}

Guidelines:
- Create a delicious, well-balanced recipe
- Use appropriate cooking techniques for the style
- Include exact measurements and clear instructions
- Make the imagePrompt descriptive for food photography
- Ensure all ingredients are commonly available
- Consider prep and cook times realistically
- Make it accessible for home cooks
- Assign difficulty level: "easy" (simple ingredients, basic techniques), "medium" (moderate complexity), or "hard" (advanced techniques, many steps)
- INTELLIGENT SERVING SIZE: Determine appropriate servings based on the recipe type and context:
  * Individual items (ice cream sundae, midnight snack, single dessert) → 1 serving
  * Romantic/intimate meals (dinner for two, date night) → 2 servings  
  * Family meals (standard dinner, lunch) → 4 servings
  * Large gatherings (turkey roast, holiday feast, party food) → 6-8 servings
  * Appetizers/small plates → 4-6 servings
  * Consider the dish type, meal context, and typical portion expectations

Return ONLY the JSON object, no other text.`;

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

    const imagePrompt = `Professional food photography: ${recipeTitle}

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
        description: recipe.description?.slice(0, 500) || null,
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
