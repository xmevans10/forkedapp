// Barrel export for utility functions
// Utils will be exported here as they are created

// Export validation utilities
export { validateRecipe, sanitizeRecipe, safeArray, formatIngredientDisplay, toRecipeInsert } from './validation';

// Export telemetry utilities
export { 
  logTelemetry, 
  logImageRetryClicked, 
  logImageRetrySuccess, 
  logImageRetryFailed,
  logImageLoadStart,
  logImageLoadEnd,
  logImageLoadError,
  logFeedFirstPaint,
  logFeedScrollJank
} from './telemetry';

// Export formatting utilities
export { formatServingsMultiplier, formatLikeCount, formatTimeAgo, formatDuration } from './formatting';

// Export image utilities
export { getImageVariantUrl, appendCacheVersion } from './image-utils';

// Export security utilities
export { sanitizeInput, containsPromptInjection, containsSensitiveModelOutput, isEmptyLikePrompt, isNonFoodPrompt, containsInappropriateContent } from './security';

// Export analytics utilities
export { RecipeAnalytics, useRecipeAnalytics } from './analytics';
export type { 
  RecipeInteractionEvent, 
  RecipeImpressionEvent, 
  RecipeActionEvent, 
  RecipeSearchEvent, 
  RecipeGenerationEvent 
} from './analytics';

// Export offline storage utilities
export { OfflineStorage, useOfflineStorage } from './offlineStorage';
export type { OfflineRecipe, OfflineAction } from './offlineStorage';

// Export recipe utilities (transformation, deduplication, payloads)
export {
  ensureString,
  parseJsonArraySafe,
  coerceNumber,
  normalizeIngredient,
  normalizeStep,
  ensureStepsCoverIngredients,
  calculateSimilarity,
  deduplicateSavedRecipes,
  isDuplicateTitle,
  convertToRecipeInsert,
  sanitizeForInsert,
} from './recipe';


/**
 * Validate if a string is a valid UUID (v4)
 */
export function isValidUUID(uuid: string): boolean {
  if (!uuid || typeof uuid !== 'string') return false;
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
}
