/**
 * Recipe Payload Utilities
 * Shared helpers for converting and sanitizing recipes for database operations
 */

import type { RecipeInsert } from '@types';
import type { GeneratedRecipe } from '@services/recipeGeneration';
import { ensureString, safeArray, normalizeIngredient, normalizeStep } from './transform';

/**
 * Convert GeneratedRecipe to RecipeInsert for database insertion
 * Handles type mapping, field defaults, and validation
 */
export function convertToRecipeInsert(recipe: GeneratedRecipe, userId: string): RecipeInsert {
  // Validate and normalize difficulty field
  const validDifficulties = ['easy', 'medium', 'hard'] as const;
  let difficulty: 'easy' | 'medium' | 'hard' | null = null;
  if (recipe.difficulty && validDifficulties.includes(recipe.difficulty as any)) {
    difficulty = recipe.difficulty as 'easy' | 'medium' | 'hard';
  }

  return {
    user_id: userId,
    title: recipe.title,
    prompt: recipe.prompt || recipe.title,
    description: recipe.description,
    caption: recipe.caption || null,
    image_url: recipe.imageUrl || null,
    // Transform ingredients: already in correct {name, amount, unit?} format
    ingredients: safeArray(recipe.ingredients).map(normalizeIngredient),
    // Transform steps: string[] → {step, instruction, duration}
    steps: safeArray(recipe.steps).map((step, idx) => normalizeStep(step, idx)),
    style: recipe.style || null,
    dietary_tags: safeArray<string>(recipe.dietaryTags),
    difficulty,
    prep_time: recipe.prepTime || null,
    cook_time: recipe.cookTime || null,
    servings: recipe.servings || null,
    meal_type: recipe.mealType || null,
    spice_level: recipe.spiceLevel || null,
    course_type: recipe.courseType || null,
    custom_tags: safeArray<string>(recipe.customTags),
    is_public: false, // Save as draft by default - user can publish later
  };
}

/**
 * Sanitize recipe data for database insertion
 * Applies length limits, type coercion, and field defaults
 */
export function sanitizeForInsert(recipe: any): {
  title: string;
  description: string | null;
  caption: string | null;
  prompt: string | null;
  ingredients: any[];
  steps: any[];
} {
  // Sanitize ingredients: ensure name, amount, unit are strings with defaults
  const sanitizedIngredients = safeArray(recipe.ingredients).map(normalizeIngredient);
  
  // Sanitize steps: map string[] to {step, instruction, duration} format with string coercion
  const sanitizedSteps = safeArray(recipe.steps)
    .map((step: any, idx: number) => normalizeStep(step, idx))
    .filter((step: any) => step.instruction.length > 0); // Remove empty steps
  
  // Sanitize text fields with length limits
  const sanitizedTitle = ensureString(recipe.title || 'Untitled Recipe', 'Untitled Recipe', 'title')
    .trim()
    .slice(0, 200);
  
  const sanitizedDescription = recipe.description 
    ? ensureString(recipe.description, '', 'description').trim().slice(0, 200)
    : null;
  
  const sanitizedCaption = recipe.caption 
    ? ensureString(recipe.caption, '', 'caption').trim().slice(0, 200)
    : null;
  
  const sanitizedPrompt = recipe.prompt 
    ? ensureString(recipe.prompt, '', 'prompt').trim().slice(0, 500)
    : null;

  return {
    title: sanitizedTitle,
    description: sanitizedDescription,
    caption: sanitizedCaption,
    prompt: sanitizedPrompt,
    ingredients: sanitizedIngredients,
    steps: sanitizedSteps,
  };
}




