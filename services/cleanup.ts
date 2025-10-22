/**
 * Database Cleanup Utilities
 * RLS-safe cleanup operations respecting Row Level Security policies
 */

import { supabase } from './supabase';

/**
 * Authenticated per-user cleanup (respects RLS)
 * Deletes user's own recipes - RLS will validate ownership
 */
export async function cleanupUserRecipes(userId: string): Promise<{
  deleted: number;
  errors: string[];
}> {
  let deleted = 0;
  const errors: string[] = [];

  try {
    console.log(`[Cleanup] Starting cleanup for user ${userId}...`);

    // Get user's recipes
    const { data: recipes, error: fetchError } = await supabase
      .from('recipes')
      .select('id, title')
      .eq('user_id', userId);

    if (fetchError) {
      console.error('[Cleanup] Fetch error:', fetchError);
      throw fetchError;
    }

    if (!recipes || recipes.length === 0) {
      console.log('[Cleanup] No recipes found for user');
      return { deleted: 0, errors: [] };
    }

    console.log(`[Cleanup] Found ${recipes.length} recipes to delete`);

    // Delete each (RLS will validate ownership)
    for (const recipe of recipes) {
      const { error: deleteError } = await supabase
        .from('recipes')
        .delete()
        .eq('id', recipe.id)
        .eq('user_id', userId); // Explicit user check for safety

      if (deleteError) {
        const errorMsg = `${recipe.title}: ${deleteError.message}`;
        console.error(`[Cleanup] Delete error:`, errorMsg);
        errors.push(errorMsg);
      } else {
        deleted++;
        console.log(`[Cleanup] Deleted: ${recipe.title}`);
      }
    }

    console.log(`[Cleanup] Complete: Deleted ${deleted} recipes, ${errors.length} errors`);
    return { deleted, errors };
  } catch (error) {
    console.error('[Cleanup] Fatal error:', error);
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    return { deleted, errors: [errorMsg] };
  }
}

/**
 * Cleanup test/seed recipes (dev only)
 * Use with caution - requires appropriate permissions
 */
export async function cleanupTestRecipes(): Promise<{
  deleted: number;
  errors: string[];
}> {
  let deleted = 0;
  const errors: string[] = [];

  try {
    // Only delete recipes with obvious test patterns in title
    const { data: recipes, error: fetchError } = await supabase
      .from('recipes')
      .select('id, title, user_id')
      .or('title.ilike.%test%,title.ilike.%demo%,title.ilike.%sample%');

    if (fetchError) throw fetchError;

    if (!recipes || recipes.length === 0) {
      return { deleted: 0, errors: [] };
    }

    console.log(`[Cleanup] Found ${recipes.length} test recipes`);

    for (const recipe of recipes) {
      const { error: deleteError } = await supabase
        .from('recipes')
        .delete()
        .eq('id', recipe.id);

      if (deleteError) {
        errors.push(`${recipe.title}: ${deleteError.message}`);
      } else {
        deleted++;
      }
    }

    return { deleted, errors };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    return { deleted, errors: [errorMsg] };
  }
}

