#!/usr/bin/env ts-node

/**
 * Remove Highly Similar Recipes Script
 * Removes recipes with semantic similarity > 0.8 using enhanced text analysis
 */

import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';

// Load environment variables
const envPaths = [
  path.resolve(__dirname, '../.env.local'),
  path.resolve(__dirname, '../.env'),
  path.resolve(process.cwd(), '.env.local'),
  path.resolve(process.cwd(), '.env'),
  '.env.local',
  '.env'
];

let envLoaded = false;
for (const envPath of envPaths) {
  if (fs.existsSync(envPath)) {
    console.log(`📄 Loading from: ${envPath}`);
    dotenv.config({ path: envPath });
    envLoaded = true;
    break;
  }
}

if (!envLoaded) {
  console.warn('⚠️ No .env files found, using system environment variables only');
}

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing required environment variables');
  process.exit(1);
}

// Import Supabase after env vars are loaded
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

interface Recipe {
  id: string;
  title: string;
  description?: string;
  ingredients: any[];
  steps: any[];
  created_at: string;
}

/**
 * Calculate text similarity using word overlap
 */
function calculateTextSimilarity(text1: string, text2: string): number {
  if (!text1 || !text2) return 0;

  const words1 = text1.toLowerCase().split(/\W+/).filter(w => w.length > 2);
  const words2 = text2.toLowerCase().split(/\W+/).filter(w => w.length > 2);

  if (words1.length === 0 || words2.length === 0) return 0;

  const set1 = new Set(words1);
  const set2 = new Set(words2);

  const intersection = new Set([...set1].filter(x => set2.has(x)));
  const union = new Set([...set1, ...set2]);

  return intersection.size / union.size;
}

/**
 * Enhanced semantic similarity calculation
 */
function calculateSemanticSimilarity(recipe1: Recipe, recipe2: Recipe): { similarity: number; reasons: string[] } {
  const reasons: string[] = [];

  // Title similarity (most important)
  const titleSim = calculateTextSimilarity(recipe1.title, recipe2.title);
  if (titleSim > 0.7) reasons.push(`Title: ${(titleSim * 100).toFixed(1)}%`);

  // Description similarity
  const desc1 = recipe1.description || '';
  const desc2 = recipe2.description || '';
  const descSim = calculateTextSimilarity(desc1, desc2);
  if (descSim > 0.6) reasons.push(`Description: ${(descSim * 100).toFixed(1)}%`);

  // Ingredients similarity (very important)
  const ingredients1 = recipe1.ingredients?.map((ing: any) => ing.name?.toLowerCase().trim()).filter(Boolean) || [];
  const ingredients2 = recipe2.ingredients?.map((ing: any) => ing.name?.toLowerCase().trim()).filter(Boolean) || [];
  const ingredientSim = calculateIngredientSimilarity(ingredients1, ingredients2);
  if (ingredientSim > 0.8) reasons.push(`Ingredients: ${(ingredientSim * 100).toFixed(1)}%`);

  // Steps similarity (less weighted)
  const steps1 = recipe1.steps?.map((step: any) => typeof step === 'string' ? step : step.instruction).filter(Boolean) || [];
  const steps2 = recipe2.steps?.map((step: any) => typeof step === 'string' ? step : step.instruction).filter(Boolean) || [];
  const stepsSim = calculateTextSimilarity(steps1.join(' '), steps2.join(' '));
  if (stepsSim > 0.6) reasons.push(`Steps: ${(stepsSim * 100).toFixed(1)}%`);

  // Cuisine/style similarity based on keywords
  const cuisineSim = calculateCuisineSimilarity(recipe1, recipe2);
  if (cuisineSim > 0.5) reasons.push(`Cuisine: ${(cuisineSim * 100).toFixed(1)}%`);

  // Weighted similarity calculation (adjusted for more semantic analysis)
  const overallSimilarity = (
    titleSim * 0.3 +      // Title is important but not everything
    descSim * 0.2 +       // Description provides context
    ingredientSim * 0.35 + // Ingredients are most indicative of similarity
    stepsSim * 0.1 +      // Steps show preparation method
    cuisineSim * 0.05     // Cuisine style provides some context
  );

  return { similarity: overallSimilarity, reasons };
}

/**
 * Calculate similarity between ingredient lists
 */
function calculateIngredientSimilarity(ingredients1: string[], ingredients2: string[]): number {
  if (ingredients1.length === 0 || ingredients2.length === 0) return 0;

  const set1 = new Set(ingredients1);
  const set2 = new Set(ingredients2);

  // Count common ingredients
  let commonCount = 0;
  for (const ing of set1) {
    if (set2.has(ing)) commonCount++;
  }

  // Calculate Jaccard similarity
  const union = new Set([...set1, ...set2]);
  return commonCount / union.size;
}

/**
 * Calculate cuisine/style similarity based on keywords
 */
function calculateCuisineSimilarity(recipe1: Recipe, recipe2: Recipe): number {
  const cuisineKeywords = [
    'italian', 'italian cuisine', 'pasta', 'pizza', 'risotto', 'carbonara',
    'asian', 'asian fusion', 'chinese', 'japanese', 'thai', 'vietnamese', 'sushi', 'ramen', 'pad thai',
    'mexican', 'tacos', 'enchiladas', 'burritos', 'guacamole',
    'mediterranean', 'greek', 'tzatziki', 'falafel', 'hummus',
    'bbq', 'grilled', 'smoked', 'barbecue', 'ribs', 'brisket',
    'french', 'bistro', 'crepes', 'coq au vin',
    'indian', 'curry', 'masala', 'tandoori',
    'american', 'burger', 'hot dog', 'mac and cheese'
  ];

  const text1 = `${recipe1.title} ${recipe1.description || ''}`.toLowerCase();
  const text2 = `${recipe2.title} ${recipe2.description || ''}`.toLowerCase();

  let matches1 = 0;
  let matches2 = 0;

  for (const keyword of cuisineKeywords) {
    if (text1.includes(keyword)) matches1++;
    if (text2.includes(keyword)) matches2++;
  }

  if (matches1 === 0 && matches2 === 0) return 0;

  // If both recipes match the same cuisine keywords, they're more similar
  const commonMatches = Math.min(matches1, matches2);
  const totalMatches = Math.max(matches1, matches2);

  return totalMatches > 0 ? commonMatches / totalMatches : 0;
}

/**
 * Find recipes with high semantic similarity (> 0.8)
 */
function findHighlySimilarRecipes(recipes: Recipe[], threshold: number = 0.8): Array<{recipe1: Recipe, recipe2: Recipe, similarity: number, reasons: string[]}> {
  const similarPairs: Array<{recipe1: Recipe, recipe2: Recipe, similarity: number, reasons: string[]}> = [];

  console.log(`🔍 Analyzing ${recipes.length} recipes for high similarity (threshold: ${(threshold * 100).toFixed(1)}%)...`);

  let processed = 0;
  const totalComparisons = (recipes.length * (recipes.length - 1)) / 2;

  for (let i = 0; i < recipes.length; i++) {
    for (let j = i + 1; j < recipes.length; j++) {
      const result = calculateSemanticSimilarity(recipes[i], recipes[j]);

      if (result.similarity > threshold) {
        similarPairs.push({
          recipe1: recipes[i],
          recipe2: recipes[j],
          similarity: result.similarity,
          reasons: result.reasons
        });
      }

      processed++;
      if (processed % 1000 === 0 || processed === totalComparisons) {
        console.log(`  Processed ${processed}/${totalComparisons} comparisons, found ${similarPairs.length} similar pairs...`);
      }
    }
  }

  console.log(`✅ Found ${similarPairs.length} recipe pairs with > ${(threshold * 100).toFixed(1)}% semantic similarity`);
  return similarPairs;
}

/**
 * Remove highly similar recipes, keeping the oldest one
 */
async function removeHighlySimilarRecipes(similarPairs: Array<{recipe1: Recipe, recipe2: Recipe, similarity: number, reasons: string[]}>): Promise<void> {
  const recipesToDelete = new Set<string>();
  const recipesToKeep = new Set<string>();

  console.log('\n🗑️  Determining which recipes to remove...');

  // Process each similar pair
  for (const pair of similarPairs) {
    const recipe1 = pair.recipe1;
    const recipe2 = pair.recipe2;

    // Skip if we've already processed these recipes
    if (recipesToDelete.has(recipe1.id) || recipesToDelete.has(recipe2.id) ||
        recipesToKeep.has(recipe1.id) || recipesToKeep.has(recipe2.id)) {
      continue;
    }

    // Keep the older recipe (earlier created_at)
    const date1 = new Date(recipe1.created_at);
    const date2 = new Date(recipe2.created_at);

    if (date1 <= date2) {
      recipesToKeep.add(recipe1.id);
      recipesToDelete.add(recipe2.id);
      console.log(`  Keep: "${recipe1.title}" (${recipe1.created_at.substring(0, 19)})`);
      console.log(`  Delete: "${recipe2.title}" (${recipe2.created_at.substring(0, 19)})`);
    } else {
      recipesToKeep.add(recipe2.id);
      recipesToDelete.add(recipe1.id);
      console.log(`  Keep: "${recipe2.title}" (${recipe2.created_at.substring(0, 19)})`);
      console.log(`  Delete: "${recipe1.title}" (${recipe1.created_at.substring(0, 19)})`);
    }

    console.log(`  Similarity: ${(pair.similarity * 100).toFixed(1)}% (${pair.reasons.join(', ')})`);
    console.log('');
  }

  console.log(`📊 Summary:`);
  console.log(`  Recipes to keep: ${recipesToKeep.size}`);
  console.log(`  Recipes to delete: ${recipesToDelete.size}`);

  if (recipesToDelete.size === 0) {
    console.log('✨ No highly similar recipes found to remove!');
    return;
  }

  // Confirm before deleting
  console.log('\n⚠️  About to delete the following recipes:');
  for (const recipeId of recipesToDelete) {
    const recipe = await supabase
      .from('recipes')
      .select('id, title, created_at')
      .eq('id', recipeId)
      .single();

    if (recipe.data) {
      console.log(`  - "${recipe.data.title}" (ID: ${recipe.data.id})`);
    }
  }

  // Get user confirmation (in a real script, you'd want this)
  console.log('\n🚨 DELETING RECIPES IN 5 SECONDS... Press Ctrl+C to cancel');
  await new Promise(resolve => setTimeout(resolve, 5000));

  // Delete the highly similar recipes
  console.log('\n🗑️  Deleting highly similar recipes...');
  let deletedCount = 0;

  for (const recipeId of recipesToDelete) {
    // First, set the recipe_id to NULL in bot_generation_log to avoid foreign key constraint issues
    try {
      await supabase
        .from('bot_generation_log')
        .update({ recipe_id: null })
        .eq('recipe_id', recipeId);
    } catch (logError) {
      console.warn(`⚠️  Could not update bot_generation_log for recipe ${recipeId}:`, logError);
      // Continue with deletion anyway
    }

    // Now delete the recipe
    const { error } = await supabase
      .from('recipes')
      .delete()
      .eq('id', recipeId);

    if (error) {
      console.error(`❌ Failed to delete recipe ${recipeId}:`, error);
    } else {
      deletedCount++;
      console.log(`✅ Deleted recipe: ${recipeId}`);
    }

    // Small delay to avoid overwhelming the database
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  console.log(`\n🎉 Successfully removed ${deletedCount} highly similar recipes!`);
}

/**
 * Main function
 */
async function main() {
  console.log('🧹 High Similarity Recipe Removal Script');
  console.log('=======================================\n');

  try {
    // Fetch all recipes
    console.log('📥 Fetching all recipes from database...');
    const { data: recipes, error } = await supabase
      .from('recipes')
      .select('id, title, description, ingredients, steps, created_at')
      .order('created_at', { ascending: true });

    if (error) {
      console.error('❌ Failed to fetch recipes:', error);
      process.exit(1);
    }

    console.log(`✅ Found ${recipes?.length || 0} recipes in database`);

    if (!recipes || recipes.length < 2) {
      console.log('ℹ️  Not enough recipes to check for similarity');
      return;
    }

    // Find highly similar recipes
    const similarPairs = findHighlySimilarRecipes(recipes, 0.8);

    if (similarPairs.length === 0) {
      console.log('✨ No highly similar recipes found!');
      return;
    }

    // Remove highly similar recipes
    await removeHighlySimilarRecipes(similarPairs);

    console.log('\n🎉 High similarity removal complete!');

  } catch (error) {
    console.error('❌ Script failed:', error);
    process.exit(1);
  }
}

// Run the script
if (require.main === module) {
  main();
}
