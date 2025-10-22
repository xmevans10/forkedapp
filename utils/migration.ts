/**
 * Recipe Data Migration Utilities
 * Normalizes local recipes and manages DB backfill
 */

import { useRecipeStore } from '@stores/recipeStore';
import { validateRecipe, safeArray } from '@utils/validation';
import { logTelemetry } from '@utils/telemetry';

/**
 * Normalize local recipes in AsyncStorage
 * Coerces null arrays to empty arrays, validates structure
 */
export async function normalizeLocalRecipes(): Promise<{
  total: number;
  normalized: number;
  quarantined: number;
}> {
  const { savedRecipes } = useRecipeStore.getState();
  let normalized = 0;
  let quarantined = 0;

  console.log(`[Migration] Starting normalization of ${savedRecipes.length} local recipes...`);

  const updated = savedRecipes.map((recipe: any) => {
    const validation = validateRecipe(recipe);
    
    if (validation.valid) {
      normalized++;
      return validation.recipe;
    } else {
      quarantined++;
      console.warn('[Migration] Quarantined malformed recipe:', validation.errors);
      logTelemetry('recipe_quarantined', { 
        recipe_id: recipe.id || recipe.temp_id, 
        errors: validation.errors 
      });
      
      // Attempt coercion to save what we can
      return {
        ...recipe,
        ingredients: safeArray(recipe.ingredients),
        steps: safeArray(recipe.steps),
        dietaryTags: safeArray(recipe.dietaryTags || recipe.dietary_tags),
        description: recipe.description || '',
        prompt: recipe.prompt || recipe.title || 'Unknown',
      };
    }
  });

  // Update store with normalized recipes
  useRecipeStore.setState({ savedRecipes: updated });

  console.log(`[Migration] Normalization complete: ${normalized} valid, ${quarantined} quarantined`);
  logTelemetry('migration_normalization_complete', { 
    total: savedRecipes.length, 
    normalized, 
    quarantined 
  });

  return { total: savedRecipes.length, normalized, quarantined };
}

