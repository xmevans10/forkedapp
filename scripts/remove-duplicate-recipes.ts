#!/usr/bin/env ts-node

/**
 * Remove Duplicate Recipes Script
 * Removes recipes with semantic similarity >= 0.95
 * Keeps the oldest recipe when duplicates are found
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
  console.error('❌ Missing required environment variables:');
  console.error('  EXPO_PUBLIC_SUPABASE_URL:', !!supabaseUrl);
  console.error('  SUPABASE_SERVICE_ROLE_KEY:', !!supabaseServiceKey);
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
  user_id: string;
  title: string;
  description?: string;
  prompt?: string;
  ingredients: any[];
  steps: any[];
  created_at: string;
}

interface SimilarityResult {
  recipe1: Recipe;
  recipe2: Recipe;
  similarity: number;
  reasons: string[];
}

/**
 * Calculate semantic similarity between two recipes
 */
function calculateRecipeSimilarity(recipe1: Recipe, recipe2: Recipe): SimilarityResult {
  const reasons: string[] = [];

  // Title similarity (most important - weighted heavily)
  const titleSim = calculateTextSimilarity(recipe1.title, recipe2.title);
  if (titleSim > 0.8) reasons.push(`Title: ${(titleSim * 100).toFixed(1)}%`);

  // Description similarity
  const desc1 = recipe1.description || '';
  const desc2 = recipe2.description || '';
  const descSim = calculateTextSimilarity(desc1, desc2);
  if (descSim > 0.7) reasons.push(`Description: ${(descSim * 100).toFixed(1)}%`);

  // Ingredients similarity
  const ingredients1 = recipe1.ingredients?.map((ing: any) => ing.name?.toLowerCase()).filter(Boolean) || [];
  const ingredients2 = recipe2.ingredients?.map((ing: any) => ing.name?.toLowerCase()).filter(Boolean) || [];
  const ingredientSim = calculateSetSimilarity(ingredients1, ingredients2);
  if (ingredientSim > 0.8) reasons.push(`Ingredients: ${(ingredientSim * 100).toFixed(1)}%`);

  // Steps similarity (less weighted)
  const steps1 = recipe1.steps?.map((step: any) => typeof step === 'string' ? step : step.instruction).filter(Boolean) || [];
  const steps2 = recipe2.steps?.map((step: any) => typeof step === 'string' ? step : step.instruction).filter(Boolean) || [];
  const stepsSim = calculateTextSimilarity(steps1.join(' '), steps2.join(' '));
  if (stepsSim > 0.7) reasons.push(`Steps: ${(stepsSim * 100).toFixed(1)}%`);

  // Weighted similarity calculation
  const overallSimilarity = (
    titleSim * 0.4 +      // Title is most important
    descSim * 0.25 +      // Description is important
    ingredientSim * 0.25 + // Ingredients are important
    stepsSim * 0.1        // Steps are least important
  );

  return {
    recipe1,
    recipe2,
    similarity: overallSimilarity,
    reasons
  };
}

/**
 * Calculate similarity between two text strings using word overlap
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
 * Calculate similarity between two sets of strings
 */
function calculateSetSimilarity(set1: string[], set2: string[]): number {
  if (set1.length === 0 || set2.length === 0) return 0;

  const setA = new Set(set1);
  const setB = new Set(set2);

  const intersection = new Set([...setA].filter(x => setB.has(x)));
  const union = new Set([...setA, ...setB]);

  return intersection.size / union.size;
}

/**
 * Find duplicate recipes with high similarity
 */
async function findDuplicateRecipes(recipes: Recipe[], threshold: number = 0.95): Promise<SimilarityResult[]> {
  const duplicates: SimilarityResult[] = [];

  console.log(`🔍 Analyzing ${recipes.length} recipes for duplicates (threshold: ${(threshold * 100).toFixed(1)}%)...`);

  // Compare each recipe with every other recipe
  for (let i = 0; i < recipes.length; i++) {
    for (let j = i + 1; j < recipes.length; j++) {
      const similarity = calculateRecipeSimilarity(recipes[i], recipes[j]);

      if (similarity.similarity >= threshold) {
        duplicates.push(similarity);

        if (duplicates.length % 100 === 0) {
          console.log(`  Found ${duplicates.length} duplicate pairs so far...`);
        }
      }
    }
  }

  console.log(`✅ Found ${duplicates.length} duplicate pairs with >= ${(threshold * 100).toFixed(1)}% similarity`);
  return duplicates;
}

/**
 * Remove duplicate recipes, keeping the oldest one
 */
async function removeDuplicateRecipes(duplicates: SimilarityResult[]): Promise<void> {
  const recipesToDelete = new Set<string>();
  const recipesToKeep = new Set<string>();

  console.log('\n🗑️  Determining which recipes to remove...');

  // Group duplicates and decide which to keep/delete
  for (const duplicate of duplicates) {
    const recipe1 = duplicate.recipe1;
    const recipe2 = duplicate.recipe2;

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

    console.log(`  Similarity: ${(duplicate.similarity * 100).toFixed(1)}% (${duplicate.reasons.join(', ')})`);
    console.log('');
  }

  console.log(`📊 Summary:`);
  console.log(`  Recipes to keep: ${recipesToKeep.size}`);
  console.log(`  Recipes to delete: ${recipesToDelete.size}`);

  if (recipesToDelete.size === 0) {
    console.log('✨ No duplicates found to remove!');
    return;
  }

  // Confirm before deleting
  console.log('\n⚠️  About to delete the following recipes:');
  for (const recipeId of recipesToDelete) {
    const recipe = await supabase
      .from('recipes')
      .select('id, title, created_at, user_id')
      .eq('id', recipeId)
      .single();

    if (recipe.data) {
      console.log(`  - "${recipe.data.title}" (ID: ${recipe.data.id})`);
    }
  }

  // Get user confirmation (in a real script, you'd want this)
  console.log('\n🚨 DELETING RECIPES IN 5 SECONDS... Press Ctrl+C to cancel');
  await new Promise(resolve => setTimeout(resolve, 5000));

  // Delete the duplicate recipes
  console.log('\n🗑️  Deleting duplicate recipes...');
  let deletedCount = 0;

  for (const recipeId of recipesToDelete) {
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

  console.log(`\n🎉 Successfully removed ${deletedCount} duplicate recipes!`);
}

/**
 * Main function
 */
async function main() {
  console.log('🧹 Recipe Duplicate Removal Script');
  console.log('==================================\n');

  try {
    // Fetch all recipes
    console.log('📥 Fetching all recipes from database...');
    const { data: recipes, error } = await supabase
      .from('recipes')
      .select('id, user_id, title, description, prompt, ingredients, steps, created_at')
      .order('created_at', { ascending: true });

    if (error) {
      console.error('❌ Failed to fetch recipes:', error);
      process.exit(1);
    }

    console.log(`✅ Found ${recipes?.length || 0} recipes in database`);

    if (!recipes || recipes.length < 2) {
      console.log('ℹ️  Not enough recipes to check for duplicates');
      return;
    }

    // Find duplicates
    const duplicates = await findDuplicateRecipes(recipes, 0.95);

    if (duplicates.length === 0) {
      console.log('✨ No duplicates found!');
      return;
    }

    // Remove duplicates
    await removeDuplicateRecipes(duplicates);

    console.log('\n🎉 Duplicate removal complete!');

  } catch (error) {
    console.error('❌ Script failed:', error);
    process.exit(1);
  }
}

// Run the script
if (require.main === module) {
  main();
}







