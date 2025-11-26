#!/usr/bin/env ts-node

/**
 * Remove Exact Duplicate Recipes Script
 * Removes recipes with identical titles, keeping the oldest one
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

interface DuplicateGroup {
  title: string;
  recipes: Array<{
    id: string;
    created_at: string;
  }>;
}

/**
 * Find exact title duplicates
 */
async function findExactDuplicates(): Promise<DuplicateGroup[]> {
  console.log('🔍 Finding exact title duplicates...');

  // Get all titles with their counts
  const { data: titleCounts, error: countError } = await supabase
    .rpc('get_duplicate_titles');

  if (countError) {
    // Fallback: use raw SQL
    const { data: rawData, error: rawError } = await supabase
      .from('recipes')
      .select('title, id, created_at')
      .order('title', { ascending: true });

    if (rawError) {
      console.error('❌ Failed to fetch recipes:', rawError);
      process.exit(1);
    }

    // Group by title manually
    const titleGroups: { [key: string]: DuplicateGroup } = {};

    for (const recipe of rawData!) {
      if (!titleGroups[recipe.title]) {
        titleGroups[recipe.title] = {
          title: recipe.title,
          recipes: []
        };
      }
      titleGroups[recipe.title].recipes.push({
        id: recipe.id,
        created_at: recipe.created_at
      });
    }

    const duplicates = Object.values(titleGroups)
      .filter(group => group.recipes.length > 1)
      .sort((a, b) => b.recipes.length - a.recipes.length);

    console.log(`✅ Found ${duplicates.length} titles with duplicates`);
    return duplicates;
  }

  // Use the RPC function result
  const duplicates = titleCounts
    .filter((item: any) => item.count > 1)
    .map((item: any) => ({
      title: item.title,
      recipes: [] as Array<{id: string, created_at: string}>
    }));

  // Get the actual recipe details for each duplicate title
  for (const duplicate of duplicates) {
    const { data: recipes } = await supabase
      .from('recipes')
      .select('id, created_at')
      .eq('title', duplicate.title)
      .order('created_at', { ascending: true });

    if (recipes) {
      duplicate.recipes = recipes.map(r => ({
        id: r.id,
        created_at: r.created_at
      }));
    }
  }

  console.log(`✅ Found ${duplicates.length} titles with duplicates`);
  return duplicates;
}

/**
 * Remove exact duplicates, keeping the oldest one
 */
async function removeExactDuplicates(duplicateGroups: DuplicateGroup[]): Promise<void> {
  const recipesToDelete: string[] = [];

  console.log('\n🗑️  Determining which recipes to remove...');

  for (const group of duplicateGroups) {
    console.log(`\n📋 Title: "${group.title}" (${group.recipes.length} copies)`);

    // Sort by creation date (oldest first)
    const sortedRecipes = group.recipes.sort((a, b) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );

    // Keep the oldest (first), delete the rest
    const toKeep = sortedRecipes[0];
    const toDelete = sortedRecipes.slice(1);

    console.log(`  ✅ Keep: ${toKeep.id} (${toKeep.created_at.substring(0, 19)})`);

    for (const recipe of toDelete) {
      console.log(`  🗑️  Delete: ${recipe.id} (${recipe.created_at.substring(0, 19)})`);
      recipesToDelete.push(recipe.id);
    }
  }

  console.log(`\n📊 Summary:`);
  console.log(`  Total duplicate recipes to delete: ${recipesToDelete.length}`);

  if (recipesToDelete.length === 0) {
    console.log('✨ No exact duplicates found to remove!');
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

  // Delete the duplicate recipes
  console.log('\n🗑️  Deleting exact duplicate recipes...');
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

  console.log(`\n🎉 Successfully removed ${deletedCount} exact duplicate recipes!`);
}

/**
 * Main function
 */
async function main() {
  console.log('🧹 Exact Duplicate Removal Script');
  console.log('=================================\n');

  try {
    // Find exact duplicates
    const duplicates = await findExactDuplicates();

    if (duplicates.length === 0) {
      console.log('✨ No exact duplicates found!');
      return;
    }

    // Remove exact duplicates
    await removeExactDuplicates(duplicates);

    console.log('\n🎉 Exact duplicate removal complete!');

  } catch (error) {
    console.error('❌ Script failed:', error);
    process.exit(1);
  }
}

// Run the script
if (require.main === module) {
  main();
}







