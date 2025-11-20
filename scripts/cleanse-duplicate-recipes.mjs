/**
 * Script to identify and remove duplicate/similar recipes from the database
 * 
 * This script:
 * 1. Fetches all recipes from the database
 * 2. Compares recipes using title similarity
 * 3. Groups similar recipes together
 * 4. Keeps the oldest recipe in each group (or the one with most engagement)
 * 5. Deletes the duplicates
 * 
 * Usage: node scripts/cleanse-duplicate-recipes.mjs [--dry-run] [--threshold=0.8]
 */

import { createClient } from '@supabase/supabase-js';

// Initialize Supabase client - reads from environment variables
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('Error: EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY must be set');
    console.error('Please run: export EXPO_PUBLIC_SUPABASE_URL=your_url');
    console.error('           export EXPO_PUBLIC_SUPABASE_ANON_KEY=your_key');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Levenshtein distance for string similarity
function levenshteinDistance(str1, str2) {
    const len1 = str1.length;
    const len2 = str2.length;
    const matrix = [];

    for (let i = 0; i <= len1; i++) {
        matrix[i] = [i];
    }

    for (let j = 0; j <= len2; j++) {
        matrix[0][j] = j;
    }

    for (let i = 1; i <= len1; i++) {
        for (let j = 1; j <= len2; j++) {
            const cost = str1[i - 1] === str2[j - 1] ? 0 : 1;
            matrix[i][j] = Math.min(
                matrix[i - 1][j] + 1,      // deletion
                matrix[i][j - 1] + 1,      // insertion
                matrix[i - 1][j - 1] + cost // substitution
            );
        }
    }

    return matrix[len1][len2];
}

// Calculate similarity ratio (0 to 1, where 1 is identical)
function similarityRatio(str1, str2) {
    const distance = levenshteinDistance(str1.toLowerCase(), str2.toLowerCase());
    const maxLength = Math.max(str1.length, str2.length);
    return maxLength === 0 ? 1 : 1 - distance / maxLength;
}

async function fetchAllRecipes() {
    console.log('Fetching all recipes from database...');

    const { data, error } = await supabase
        .from('recipes')
        .select('id, title, user_id, created_at, prompt, description')
        .order('created_at', { ascending: true });

    if (error) {
        console.error('Error fetching recipes:', error);
        throw error;
    }

    console.log(`Found ${data?.length || 0} recipes`);
    return data || [];
}

async function getRecipeEngagement(recipeId) {
    // Get fork count
    const { count: forkCount } = await supabase
        .from('remixes')
        .select('*', { count: 'exact', head: true })
        .eq('original_recipe_id', recipeId);

    // Get like count
    const { count: likeCount } = await supabase
        .from('likes')
        .select('*', { count: 'exact', head: true })
        .eq('recipe_id', recipeId);

    return (forkCount || 0) + (likeCount || 0);
}

function findDuplicateGroups(recipes, threshold = 0.85) {
    const groups = [];
    const processed = new Set();

    for (let i = 0; i < recipes.length; i++) {
        if (processed.has(recipes[i].id)) continue;

        const group = {
            representative: recipes[i],
            duplicates: [],
            similarity: 1.0
        };

        for (let j = i + 1; j < recipes.length; j++) {
            if (processed.has(recipes[j].id)) continue;

            const similarity = similarityRatio(recipes[i].title, recipes[j].title);

            if (similarity >= threshold) {
                group.duplicates.push(recipes[j]);
                processed.add(recipes[j].id);
            }
        }

        if (group.duplicates.length > 0) {
            processed.add(recipes[i].id);
            groups.push(group);
        }
    }

    return groups;
}

async function selectBestRecipe(recipes) {
    // Get engagement metrics for all recipes
    const recipesWithEngagement = await Promise.all(
        recipes.map(async (recipe) => ({
            recipe,
            engagement: await getRecipeEngagement(recipe.id)
        }))
    );

    // Sort by engagement (descending), then by creation date (ascending - keep oldest)
    recipesWithEngagement.sort((a, b) => {
        if (b.engagement !== a.engagement) {
            return b.engagement - a.engagement;
        }
        return new Date(a.recipe.created_at).getTime() - new Date(b.recipe.created_at).getTime();
    });

    return recipesWithEngagement[0].recipe;
}

async function deleteRecipe(recipeId) {
    // Delete associated data first (due to foreign key constraints)

    // Delete likes
    await supabase.from('likes').delete().eq('recipe_id', recipeId);

    // Delete remixes where this is the original or remixed recipe
    await supabase.from('remixes').delete().eq('original_recipe_id', recipeId);
    await supabase.from('remixes').delete().eq('remixed_recipe_id', recipeId);

    // Delete cooking sessions
    await supabase.from('cooking_sessions').delete().eq('recipe_id', recipeId);

    // Delete reviews
    await supabase.from('reviews').delete().eq('recipe_id', recipeId);

    // Delete bot generation logs
    await supabase.from('bot_generation_log').delete().eq('recipe_id', recipeId);

    // Finally, delete the recipe
    const { error } = await supabase.from('recipes').delete().eq('id', recipeId);

    if (error) {
        console.error(`Error deleting recipe ${recipeId}:`, error);
        throw error;
    }
}

async function main() {
    const args = process.argv.slice(2);
    const isDryRun = args.includes('--dry-run');
    const thresholdArg = args.find(arg => arg.startsWith('--threshold='));
    const threshold = thresholdArg ? parseFloat(thresholdArg.split('=')[1]) : 0.85;

    console.log('=== Recipe Duplicate Cleansing Script ===');
    console.log(`Mode: ${isDryRun ? 'DRY RUN (no changes will be made)' : 'LIVE (will delete duplicates)'}`);
    console.log(`Similarity threshold: ${threshold * 100}%\n`);

    // Fetch all recipes
    const recipes = await fetchAllRecipes();

    // Find duplicate groups
    console.log('\nAnalyzing recipes for duplicates...');
    const duplicateGroups = findDuplicateGroups(recipes, threshold);

    if (duplicateGroups.length === 0) {
        console.log('\n✅ No duplicate recipes found!');
        return;
    }

    console.log(`\n⚠️  Found ${duplicateGroups.length} groups of similar recipes:\n`);

    let totalDuplicates = 0;
    const recipesToDelete = [];

    for (const group of duplicateGroups) {
        const allRecipes = [group.representative, ...group.duplicates];
        const bestRecipe = await selectBestRecipe(allRecipes);
        const toDelete = allRecipes.filter(r => r.id !== bestRecipe.id);

        totalDuplicates += toDelete.length;

        console.log(`\nGroup (${toDelete.length + 1} similar recipes):`);
        console.log(`  ✓ KEEP: "${bestRecipe.title}" (ID: ${bestRecipe.id}, Created: ${bestRecipe.created_at})`);

        for (const dup of toDelete) {
            console.log(`  ✗ DELETE: "${dup.title}" (ID: ${dup.id}, Created: ${dup.created_at})`);
            recipesToDelete.push(dup.id);
        }
    }

    console.log(`\n\n=== Summary ===`);
    console.log(`Total recipes: ${recipes.length}`);
    console.log(`Duplicate groups: ${duplicateGroups.length}`);
    console.log(`Recipes to delete: ${totalDuplicates}`);
    console.log(`Recipes to keep: ${recipes.length - totalDuplicates}`);

    if (isDryRun) {
        console.log('\n🔍 DRY RUN - No changes were made.');
        console.log('Run without --dry-run to actually delete duplicates.');
    } else {
        console.log('\n⚠️  Deleting duplicates...');

        for (const recipeId of recipesToDelete) {
            try {
                await deleteRecipe(recipeId);
                console.log(`  ✓ Deleted recipe ${recipeId}`);
            } catch (error) {
                console.error(`  ✗ Failed to delete recipe ${recipeId}:`, error);
            }
        }

        console.log('\n✅ Cleansing complete!');
    }
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error('Script failed:', error);
        process.exit(1);
    });
