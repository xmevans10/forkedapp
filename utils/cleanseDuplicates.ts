/**
 * Recipe Duplicate Cleansing Utility
 * 
 * This can be called from within the app to cleanse duplicate recipes.
 * Import and call `cleanseDuplicateRecipes()` from your app code.
 */

import { supabase } from '../services/supabase';

declare const __DEV__: boolean;

function ensureDevMode() {
    if (!__DEV__) {
        throw new Error('[Cleanse] Duplicate cleansing utilities are only available in development builds.');
    }
}

// Levenshtein distance for string similarity
function levenshteinDistance(str1: string, str2: string): number {
    const len1 = str1.length;
    const len2 = str2.length;
    const matrix: number[][] = [];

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
function similarityRatio(str1: string, str2: string): number {
    const distance = levenshteinDistance(str1.toLowerCase(), str2.toLowerCase());
    const maxLength = Math.max(str1.length, str2.length);
    return maxLength === 0 ? 1 : 1 - distance / maxLength;
}

interface Recipe {
    id: string;
    title: string;
    user_id: string;
    created_at: string;
    prompt?: string;
    description?: string;
}

interface RecipeGroup {
    representative: Recipe;
    duplicates: Recipe[];
    similarity: number;
}

interface CleanseResult {
    totalRecipes: number;
    duplicateGroups: number;
    recipesDeleted: number;
    recipesKept: number;
    groups: RecipeGroup[];
}

async function fetchAllRecipes(): Promise<Recipe[]> {
    console.log('[Cleanse] Fetching all recipes from database...');

    const { data, error } = await supabase
        .from('recipes')
        .select('id, title, user_id, created_at, prompt, description')
        .order('created_at', { ascending: true });

    if (error) {
        console.error('[Cleanse] Error fetching recipes:', error);
        throw error;
    }

    console.log(`[Cleanse] Found ${data?.length || 0} recipes`);
    return data || [];
}

async function getRecipeEngagement(recipeId: string): Promise<number> {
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

function findDuplicateGroups(recipes: Recipe[], threshold: number = 0.85): RecipeGroup[] {
    const groups: RecipeGroup[] = [];
    const processed = new Set<string>();

    for (let i = 0; i < recipes.length; i++) {
        if (processed.has(recipes[i].id)) continue;

        const group: RecipeGroup = {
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

async function selectBestRecipe(recipes: Recipe[]): Promise<Recipe> {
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

async function deleteRecipe(recipeId: string): Promise<void> {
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
        console.error(`[Cleanse] Error deleting recipe ${recipeId}:`, error);
        throw error;
    }
}

/**
 * Analyze recipes for duplicates without deleting anything
 * @param threshold Similarity threshold (0-1), default 0.85 (85% similar)
 * @returns Analysis result with duplicate groups
 */
export async function analyzeDuplicates(threshold: number = 0.85): Promise<CleanseResult> {
    ensureDevMode();
    console.log('[Cleanse] === Recipe Duplicate Analysis ===');
    console.log(`[Cleanse] Similarity threshold: ${threshold * 100}%\n`);

    // Fetch all recipes
    const recipes = await fetchAllRecipes();

    // Find duplicate groups
    console.log('[Cleanse] Analyzing recipes for duplicates...');
    const duplicateGroups = findDuplicateGroups(recipes, threshold);

    if (duplicateGroups.length === 0) {
        console.log('[Cleanse] ✅ No duplicate recipes found!');
        return {
            totalRecipes: recipes.length,
            duplicateGroups: 0,
            recipesDeleted: 0,
            recipesKept: recipes.length,
            groups: []
        };
    }

    console.log(`[Cleanse] ⚠️  Found ${duplicateGroups.length} groups of similar recipes\n`);

    let totalDuplicates = 0;

    for (const group of duplicateGroups) {
        const allRecipes = [group.representative, ...group.duplicates];
        const bestRecipe = await selectBestRecipe(allRecipes);
        const toDelete = allRecipes.filter(r => r.id !== bestRecipe.id);

        totalDuplicates += toDelete.length;

        console.log(`[Cleanse] Group (${toDelete.length + 1} similar recipes):`);
        console.log(`[Cleanse]   ✓ KEEP: "${bestRecipe.title}" (ID: ${bestRecipe.id})`);

        for (const dup of toDelete) {
            console.log(`[Cleanse]   ✗ WOULD DELETE: "${dup.title}" (ID: ${dup.id})`);
        }
    }

    console.log(`\n[Cleanse] === Summary ===`);
    console.log(`[Cleanse] Total recipes: ${recipes.length}`);
    console.log(`[Cleanse] Duplicate groups: ${duplicateGroups.length}`);
    console.log(`[Cleanse] Recipes that would be deleted: ${totalDuplicates}`);
    console.log(`[Cleanse] Recipes that would be kept: ${recipes.length - totalDuplicates}`);

    return {
        totalRecipes: recipes.length,
        duplicateGroups: duplicateGroups.length,
        recipesDeleted: totalDuplicates,
        recipesKept: recipes.length - totalDuplicates,
        groups: duplicateGroups
    };
}

/**
 * Cleanse duplicate recipes from the database
 * @param threshold Similarity threshold (0-1), default 0.85 (85% similar)
 * @param dryRun If true, only analyze without deleting
 * @returns Cleanse result
 */
export async function cleanseDuplicateRecipes(
    threshold: number = 0.85,
    dryRun: boolean = true
): Promise<CleanseResult> {
    ensureDevMode();
    if (dryRun) {
        return analyzeDuplicates(threshold);
    }

    console.log('[Cleanse] === Recipe Duplicate Cleansing (LIVE MODE) ===');
    console.log(`[Cleanse] Similarity threshold: ${threshold * 100}%\n`);

    // Fetch all recipes
    const recipes = await fetchAllRecipes();

    // Find duplicate groups
    console.log('[Cleanse] Analyzing recipes for duplicates...');
    const duplicateGroups = findDuplicateGroups(recipes, threshold);

    if (duplicateGroups.length === 0) {
        console.log('[Cleanse] ✅ No duplicate recipes found!');
        return {
            totalRecipes: recipes.length,
            duplicateGroups: 0,
            recipesDeleted: 0,
            recipesKept: recipes.length,
            groups: []
        };
    }

    console.log(`[Cleanse] ⚠️  Found ${duplicateGroups.length} groups of similar recipes\n`);

    let totalDuplicates = 0;
    const recipesToDelete: string[] = [];

    for (const group of duplicateGroups) {
        const allRecipes = [group.representative, ...group.duplicates];
        const bestRecipe = await selectBestRecipe(allRecipes);
        const toDelete = allRecipes.filter(r => r.id !== bestRecipe.id);

        totalDuplicates += toDelete.length;

        console.log(`[Cleanse] Group (${toDelete.length + 1} similar recipes):`);
        console.log(`[Cleanse]   ✓ KEEP: "${bestRecipe.title}" (ID: ${bestRecipe.id})`);

        for (const dup of toDelete) {
            console.log(`[Cleanse]   ✗ DELETE: "${dup.title}" (ID: ${dup.id})`);
            recipesToDelete.push(dup.id);
        }
    }

    console.log(`\n[Cleanse] === Summary ===`);
    console.log(`[Cleanse] Total recipes: ${recipes.length}`);
    console.log(`[Cleanse] Duplicate groups: ${duplicateGroups.length}`);
    console.log(`[Cleanse] Recipes to delete: ${totalDuplicates}`);
    console.log(`[Cleanse] Recipes to keep: ${recipes.length - totalDuplicates}`);

    console.log('\n[Cleanse] ⚠️  Deleting duplicates...');

    for (const recipeId of recipesToDelete) {
        try {
            await deleteRecipe(recipeId);
            console.log(`[Cleanse]   ✓ Deleted recipe ${recipeId}`);
        } catch (error) {
            console.error(`[Cleanse]   ✗ Failed to delete recipe ${recipeId}:`, error);
        }
    }

    console.log('\n[Cleanse] ✅ Cleansing complete!');

    return {
        totalRecipes: recipes.length,
        duplicateGroups: duplicateGroups.length,
        recipesDeleted: totalDuplicates,
        recipesKept: recipes.length - totalDuplicates,
        groups: duplicateGroups
    };
}
