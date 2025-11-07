/**
 * Recipe Deduplication Utilities
 * Shared helpers for detecting and removing duplicate recipes
 */

/**
 * Calculate similarity between two strings using word overlap
 * Returns a value between 0 and 1, where 1 is identical
 */
export function calculateSimilarity(str1: string, str2: string): number {
  const words1 = str1.toLowerCase().split(/\s+/);
  const words2 = str2.toLowerCase().split(/\s+/);
  
  const set1 = new Set(words1);
  const set2 = new Set(words2);
  
  const intersection = new Set([...set1].filter(x => set2.has(x)));
  const union = new Set([...set1, ...set2]);
  
  return intersection.size / union.size;
}

/**
 * Deduplicates saved recipes by db_id and temp_id
 * Keeps the most recent entry when duplicates are found
 * Returns cleaned array with duplicates removed and count
 */
export function deduplicateSavedRecipes(recipes: any[]): { cleaned: any[]; duplicatesRemoved: number } {
  const seenByDbId = new Map<string, { index: number; recipe: any }>();
  const seenByTempId = new Map<string, { index: number; recipe: any }>();
  let duplicatesRemoved = 0;

  // Build maps tracking first occurrence
  recipes.forEach((recipe, index) => {
    const dbId = (recipe as any).db_id;
    const tempId = (recipe as any).temp_id;

    if (dbId) {
      if (seenByDbId.has(dbId)) {
        // Duplicate found - keep the most recent one (later index wins)
        duplicatesRemoved++;
      }
      seenByDbId.set(dbId, { index, recipe });
    }

    if (tempId) {
      if (seenByTempId.has(tempId)) {
        // Duplicate found - keep the most recent one (later index wins)
        duplicatesRemoved++;
      }
      seenByTempId.set(tempId, { index, recipe });
    }
  });

  // Build cleaned array using the maps (each map keeps latest entry for its key)
  const cleaned: any[] = [];
  const seenKeys = new Set<string>();

  seenByDbId.forEach((value) => {
    const key = `db_${value.recipe.db_id}`;
    if (!seenKeys.has(key)) {
      cleaned.push(value.recipe);
      seenKeys.add(key);
    }
  });

  seenByTempId.forEach((value) => {
    const key = `temp_${value.recipe.temp_id}`;
    if (!seenKeys.has(key)) {
      cleaned.push(value.recipe);
      seenKeys.add(key);
    }
  });

  return { cleaned, duplicatesRemoved };
}

/**
 * Check if a recipe title is similar to existing titles
 * Uses configurable similarity threshold
 */
export function isDuplicateTitle(
  newTitle: string, 
  existingTitles: string[], 
  similarityThreshold: number = 0.8
): boolean {
  const normalizedNew = newTitle.toLowerCase();
  
  return existingTitles.some(existingTitle => {
    const similarity = calculateSimilarity(normalizedNew, existingTitle.toLowerCase());
    return similarity > similarityThreshold;
  });
}





