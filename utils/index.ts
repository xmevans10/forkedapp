// Barrel export for utility functions
// Utils will be exported here as they are created

// Export validation utilities
export { validateRecipe, safeArray, formatIngredientDisplay, toRecipeInsert } from './validation';

// Export telemetry utilities
export { 
  logTelemetry, 
  logImageRetryClicked, 
  logImageRetrySuccess, 
  logImageRetryFailed 
} from './telemetry';

/**
 * Validate if a string is a valid UUID (v4)
 */
export function isValidUUID(uuid: string): boolean {
  if (!uuid || typeof uuid !== 'string') return false;
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
}
