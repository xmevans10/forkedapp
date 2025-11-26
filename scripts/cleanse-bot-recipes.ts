/**
 * Script to identify and remove duplicate/similar bot recipes from the database
 *
 * This script:
 * 1. Fetches all bot recipes from the database (by bot user IDs)
 * 2. Groups recipes by bot user (processes each bot separately)
 * 3. Within each bot, compares recipes using title similarity
 * 4. Groups similar recipes together
 * 5. Keeps the recipe with most engagement in each group
 * 6. Deletes the duplicates
 *
 * Usage: npx ts-node scripts/cleanse-bot-recipes.ts [--dry-run] [--threshold=0.8] [--bot-id=bot-user-id]
 */

import { supabase } from '../services/supabase';
import { BOT_IDS } from '../constants/botConfig';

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

async function fetchBotRecipes(botUserIds: string[]): Promise<Recipe[]> {
    console.log('Fetching bot recipes from database...');

    const { data, error } = await supabase
        .from('recipes')
        .select('id, title, user_id, created_at, prompt, description')
        .in('user_id', botUserIds)
        .order('created_at', { ascending: true });

    if (error) {
        console.error('Error fetching bot recipes:', error);
        throw error;
    }

    console.log(`Found ${data?.length || 0} bot recipes`);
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

function findDuplicateGroups(recipes: Recipe[], threshold: number = 0.80): RecipeGroup[] {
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
        console.error(`Error deleting recipe ${recipeId}:`, error);
        throw error;
    }
}

function getBotName(botId: string): string {
    const botNames: Record<string, string> = {
        [BOT_IDS.FORKED]: 'FORKED',
        [BOT_IDS.MARCO]: 'Marco Rossi (Italian)',
        [BOT_IDS.SOFIA]: 'Sofia Chen (Asian)',
        [BOT_IDS.CARLOS]: 'Carlos Mendez (Latin)',
        [BOT_IDS.EMMA]: 'Emma Thompson (Mediterranean)',
        [BOT_IDS.JAMES]: 'James Mitchell (BBQ)',
    };
    return botNames[botId] || `Bot ${botId}`;
}

async function processBotRecipes(botId: string, botRecipes: Recipe[], threshold: number, isDryRun: boolean): Promise<{ duplicatesFound: number, recipesDeleted: number }> {
    const botName = getBotName(botId);
    console.log(`\n=== Processing ${botName} (${botRecipes.length} recipes) ===`);

    // Find duplicate groups for this bot
    const duplicateGroups = findDuplicateGroups(botRecipes, threshold);

    if (duplicateGroups.length === 0) {
        console.log(`✅ No duplicate recipes found for ${botName}`);
        return { duplicatesFound: 0, recipesDeleted: 0 };
    }

    console.log(`⚠️  Found ${duplicateGroups.length} groups of similar recipes for ${botName}:\n`);

    let totalDuplicates = 0;
    const recipesToDelete: string[] = [];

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

    console.log(`\n${botName} Summary:`);
    console.log(`  Total recipes: ${botRecipes.length}`);
    console.log(`  Duplicate groups: ${duplicateGroups.length}`);
    console.log(`  Recipes to delete: ${totalDuplicates}`);
    console.log(`  Recipes to keep: ${botRecipes.length - totalDuplicates}`);

    if (!isDryRun) {
        console.log(`\n⚠️  Deleting duplicates for ${botName}...`);

        for (const recipeId of recipesToDelete) {
            try {
                await deleteRecipe(recipeId);
                console.log(`  ✓ Deleted recipe ${recipeId}`);
            } catch (error) {
                console.error(`  ✗ Failed to delete recipe ${recipeId}:`, error);
            }
        }
    }

    return { duplicatesFound: duplicateGroups.length, recipesDeleted: totalDuplicates };
}

async function main() {
    const args = process.argv.slice(2);
    const isDryRun = args.includes('--dry-run');
    const thresholdArg = args.find(arg => arg.startsWith('--threshold='));
    const botIdArg = args.find(arg => arg.startsWith('--bot-id='));

    const threshold = thresholdArg ? parseFloat(thresholdArg.split('=')[1]) : 0.80;
    const targetBotId = botIdArg ? botIdArg.split('=')[1] : null;

    console.log('=== Bot Recipe Duplicate Cleansing Script ===');
    console.log(`Mode: ${isDryRun ? 'DRY RUN (no changes will be made)' : 'LIVE (will delete duplicates)'}`);
    console.log(`Similarity threshold: ${threshold * 100}%\n`);

    // Get all bot IDs
    const allBotIds = Object.values(BOT_IDS).filter(id => id && id.length > 0);

    if (allBotIds.length === 0) {
        console.error('No bot user IDs configured!');
        process.exit(1);
    }

    // Filter to target bot if specified
    const botIdsToProcess = targetBotId ? [targetBotId] : allBotIds;

    console.log(`Processing ${botIdsToProcess.length} bot${botIdsToProcess.length > 1 ? 's' : ''}:`);
    botIdsToProcess.forEach(id => console.log(`  - ${getBotName(id)} (${id})`));
    console.log();

    // Fetch all bot recipes
    const allBotRecipes = await fetchBotRecipes(allBotIds);

    if (allBotRecipes.length === 0) {
        console.log('✅ No bot recipes found in database!');
        return;
    }

    // Group recipes by bot
    const recipesByBot: Record<string, Recipe[]> = {};
    allBotRecipes.forEach(recipe => {
        if (!recipesByBot[recipe.user_id]) {
            recipesByBot[recipe.user_id] = [];
        }
        recipesByBot[recipe.user_id].push(recipe);
    });

    // Process each bot separately
    let totalDuplicatesFound = 0;
    let totalRecipesDeleted = 0;

    for (const botId of botIdsToProcess) {
        const botRecipes = recipesByBot[botId] || [];
        if (botRecipes.length === 0) {
            console.log(`\nNo recipes found for bot ${getBotName(botId)}`);
            continue;
        }

        const { duplicatesFound, recipesDeleted } = await processBotRecipes(
            botId,
            botRecipes,
            threshold,
            isDryRun
        );

        totalDuplicatesFound += duplicatesFound;
        totalRecipesDeleted += recipesDeleted;
    }

    // Final summary
    console.log('\n\n=== Final Summary ===');
    console.log(`Total bot recipes processed: ${allBotRecipes.length}`);
    console.log(`Duplicate groups found: ${totalDuplicatesFound}`);
    console.log(`Recipes deleted: ${totalRecipesDeleted}`);
    console.log(`Recipes kept: ${allBotRecipes.length - totalRecipesDeleted}`);

    if (isDryRun) {
        console.log('\n🔍 DRY RUN - No changes were made.');
        console.log('Run without --dry-run to actually delete duplicates.');
    } else {
        console.log('\n✅ Bot recipe cleansing complete!');
    }
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error('Script failed:', error);
        process.exit(1);
    });










