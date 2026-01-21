/**
 * Recipe Validation & Data Adapters
 * Provides runtime validation and data transformation utilities
 */

import { z } from 'zod';
import { RecipeSchema, type ValidatedRecipe, type CanonicalRecipe, type RecipeInsert } from '../types/database';

// Session flag to log ingredient auto-fill warning only once
let ingredientAutoFillLogged = false;

/**
 * Sanitize recipe data before validation
 * Coerces junk/null values to safe defaults to prevent crashes
 * 
 * Purpose: Accept messy legacy/local data and normalize to safe shape
 * @param raw - Potentially malformed recipe object
 * @returns Sanitized recipe object ready for validation
 */
export function sanitizeRecipe(raw: any): any {
  if (!raw || typeof raw !== 'object') {
    return {
      title: '',
      prompt: '',
      description: '',
      ingredients: [],
      steps: [],
      dietaryTags: [],
      difficulty: 'medium',
    };
  }

  // Only keep known recipe fields to prevent Zod validation errors from unknown properties
  const knownFields = [
    'id', 'temp_id', 'db_id',
    'title', 'description', 'prompt', 'caption',
    'ingredients', 'steps', 'dietaryTags',
    'imageUrl', 'style', 'difficulty', 'prepTime', 'cookTime', 'servings',
    'mealType', 'spiceLevel', 'courseType', 'customTags',
    'sync_state', 'is_public'
  ];

  const sanitized = {} as any;
  knownFields.forEach(field => {
    if (raw.hasOwnProperty(field)) {
      sanitized[field] = raw[field];
    }
  });

  // Track if original title was empty (exactly empty string, null, or undefined)
  const originalTitleWasEmpty = !raw.title || (typeof raw.title === 'string' && raw.title === '');

  // Coerce strings to safe defaults - trim whitespace first
  if (!sanitized.title || typeof sanitized.title !== 'string') {
    sanitized.title = 'Untitled Recipe';
  } else {
    const trimmedTitle = sanitized.title.trim();
    if (trimmedTitle === '') {
      sanitized.title = 'Untitled Recipe';
    } else {
      sanitized.title = trimmedTitle;
    }
  }

  if (!sanitized.description || typeof sanitized.description !== 'string') {
    sanitized.description = '';
  }

  // Prompt requires min(1) per schema - derive from title if missing, or use fallback for empty originals
  if (!sanitized.prompt || typeof sanitized.prompt !== 'string' || sanitized.prompt.trim() === '') {
    sanitized.prompt = originalTitleWasEmpty ? 'User-generated recipe' : sanitized.title;
  } else {
    sanitized.prompt = sanitized.prompt.trim();
  }
  // Caption: sanitize and limit to 200 chars
  if (sanitized.caption && typeof sanitized.caption === 'string') {
    sanitized.caption = sanitized.caption.trim().slice(0, 200);
  } else {
    sanitized.caption = undefined;
  }

  // Coerce difficulty to valid enum or default
  const validDifficulties = ['easy', 'medium', 'hard'];
  if (!validDifficulties.includes(sanitized.difficulty)) {
    sanitized.difficulty = 'medium';
  }

  // Sanitize ingredients array - filter out null/invalid entries
  // Support both legacy {item} and new {name} formats
  // Always populate name field with fallback to 'ingredient' to prevent empty names
  if (!Array.isArray(sanitized.ingredients)) {
    sanitized.ingredients = [];
  } else {
    let autoFillCount = 0;
    sanitized.ingredients = sanitized.ingredients
      .filter(Boolean)
      .map((ing: any) => {
        if (typeof ing === 'string') {
          const trimmed = ing.trim();
          if (!trimmed) autoFillCount++;
          return { name: trimmed || 'ingredient', amount: '', unit: undefined };
        }
        const name = String(ing?.name ?? ing?.item ?? 'ingredient').trim();
        const amount = String(ing?.amount ?? '').trim();
        const unit = ing?.unit ? String(ing.unit).trim() : undefined;
        // Track if we had to auto-fill
        if (!name || name === 'ingredient') {
          if (!ing?.name && !ing?.item) autoFillCount++;
        }
        // Always ensure name is populated
        return { name: name || 'ingredient', amount, unit };
      })
      .filter((ing: any) => {
        // Filter out ingredients that are completely empty (no name and no amount)
        return !(ing.name === 'ingredient' && (!ing.amount || ing.amount.trim() === ''));
      });
    
    // Log telemetry once per session when auto-fill occurs
    if (autoFillCount > 0 && !ingredientAutoFillLogged) {
      ingredientAutoFillLogged = true;
      // Lazy import to avoid circular dependency
      import('./telemetry').then(({ logTelemetry }) => {
        logTelemetry('ingredient_auto_filled', {
          count: autoFillCount,
          recipeTitle: sanitized.title || 'unknown',
          sampleIngredient: sanitized.ingredients?.[0] || null,
        });
      }).catch(err => {
        console.warn('[Validation] Failed to log ingredient auto-fill telemetry:', err);
      });
    }
  }

  // Sanitize steps array - filter out null/empty entries
  if (!Array.isArray(sanitized.steps)) {
    sanitized.steps = [];
  } else {
    sanitized.steps = sanitized.steps
      .filter(Boolean)
      .map((step: any) => {
        if (typeof step === 'string') {
          return step.trim();
        }
        const text = String(step?.text ?? step?.instruction ?? '').trim();
        return text || null;
      })
      .filter(Boolean);
  }

  // Sanitize dietary tags array
  if (!Array.isArray(sanitized.dietaryTags)) {
    sanitized.dietaryTags = [];
  } else {
    sanitized.dietaryTags = sanitized.dietaryTags
      .filter((tag: any) => tag && typeof tag === 'string')
      .map((tag: any) => String(tag).trim());
  }

  // Sanitize new metadata fields
  // Meal type, spice level, course type: trim and limit length
  if (sanitized.mealType && typeof sanitized.mealType === 'string') {
    sanitized.mealType = sanitized.mealType.trim().slice(0, 50);
  }
  if (sanitized.spiceLevel && typeof sanitized.spiceLevel === 'string') {
    sanitized.spiceLevel = sanitized.spiceLevel.trim().slice(0, 50);
  }
  if (sanitized.courseType && typeof sanitized.courseType === 'string') {
    sanitized.courseType = sanitized.courseType.trim().slice(0, 50);
  }

  // Sanitize custom tags array (max 10 tags, 50 chars each)
  if (!Array.isArray(sanitized.customTags)) {
    sanitized.customTags = [];
  } else {
    sanitized.customTags = sanitized.customTags
      .filter((tag: any) => tag && typeof tag === 'string')
      .map((tag: any) => String(tag).trim().slice(0, 50))
      .filter((tag: string) => tag.length > 0)
      .slice(0, 10); // Max 10 tags
  }

  return sanitized;
}

/**
 * Validate recipe data at runtime
 * Returns validation result with parsed recipe or error details
 * 
 * Purpose: Safe validator that never crashes - handles all error types
 * Phase 3: Enhanced with reason codes for better diagnostics
 * @param raw - Raw recipe object (will be sanitized first)
 * @returns Validation result with recipe or detailed errors with reason codes
 */
export function validateRecipe(raw: any): { 
  valid: boolean; 
  recipe?: ValidatedRecipe; 
  errors?: string[];
  reasonCode?: string;
} {
  try {
    // First sanitize the input to coerce junk to safe defaults
    const sanitized = sanitizeRecipe(raw);
    
    // Then validate with Zod schema
    const recipe = RecipeSchema.parse(sanitized);
    return { valid: true, recipe };
  } catch (error: unknown) {
    // Handle Zod validation errors with detailed messages and reason codes
    if (error instanceof z.ZodError) {
      // Categorize validation errors by field
      const issues = error.issues || [];
      let reasonCode = 'validation_failed';
      
      // Determine primary reason code based on first critical error
      if (issues.some(i => i.path.includes('title') && i.message.includes('min'))) {
        reasonCode = 'empty_title';
      } else if (issues.some(i => i.path.includes('ingredients'))) {
        reasonCode = 'invalid_ingredients';
      } else if (issues.some(i => i.path.includes('steps'))) {
        reasonCode = 'invalid_steps';
      } else if (issues.some(i => i.path.includes('prompt'))) {
        reasonCode = 'missing_prompt';
      }
      
      return { 
        valid: false, 
        errors: issues.map((e: any) => `${e.path.join('.')}: ${e.message}`),
        reasonCode,
      };
    }
    // Handle standard JavaScript errors (TypeError, ReferenceError, etc.)
    if (error instanceof Error) {
      return { 
        valid: false, 
        errors: [error.message],
        reasonCode: 'runtime_error',
      };
    }
    // Fallback for unknown error types (primitives, null, etc.)
    return { 
      valid: false, 
      errors: [String(error) || 'Unknown validation error'],
      reasonCode: 'unknown_error',
    };
  }
}

/**
 * Safe array helper - returns empty array for null/undefined
 * Defensive programming to prevent .map() crashes
 */
export function safeArray<T>(value: T[] | null | undefined): T[] {
  return Array.isArray(value) ? value : [];
}

/**
 * Display adapter for ingredient rendering in UI
 * Supports both legacy {item} and new {name, unit} formats
 * Falls back to 'ingredient' if no name is available
 */
export function formatIngredientDisplay(ing: { name?: string; amount: string; unit?: string; item?: string }): string {
  const name = (ing.name ?? ing.item ?? 'ingredient').toString().trim() || 'ingredient';
  const amount = (ing.amount ?? '').toString().trim();
  const unit = (ing.unit ?? '').toString().trim();

  const parts = [amount, unit, name].filter(Boolean);
  const formatted = parts.length > 0 ? parts.join(' ') : name;

  // Ensure we return a clean string that React Native can render
  return formatted.replace(/\s+/g, ' ').trim();
}

/**
 * Fix incomplete descriptions that end mid-sentence or have incomplete phrases
 * Detects patterns like "Louisiana !" or incomplete sentences and fixes them
 */
export function fixIncompleteDescription(description: string | null | undefined): string {
  if (!description || typeof description !== 'string') {
    return '';
  }

  let fixed = description.trim();

  // Common cuisine/region names that might appear before incomplete punctuation
  const cuisinePatterns = [
    'Louisiana', 'Cajun', 'Creole', 'Southern', 'Italian', 'French', 'Mexican',
    'Asian', 'Mediterranean', 'American', 'European', 'Indian', 'Thai', 'Chinese',
    'Japanese', 'Korean', 'Vietnamese', 'Spanish', 'Greek', 'Turkish', 'Moroccan',
    'Lebanese', 'Ethiopian', 'Caribbean', 'Latin', 'Tex-Mex', 'Southwestern'
  ];

  // Pattern 1: Fix "Region !" followed by capital letter (incomplete phrase before new sentence)
  // Example: "A rich and flavorful Louisiana ! Tender crawfish" → "A rich and flavorful Louisiana classic. Tender crawfish"
  for (const region of cuisinePatterns) {
    const regex = new RegExp(`\\b${region}\\s*!\\s+([A-Z][a-z])`, 'gi');
    fixed = fixed.replace(regex, (match, nextWord) => {
      const fixes: Record<string, string> = {
        'Louisiana': 'Louisiana classic',
        'Cajun': 'Cajun classic',
        'Creole': 'Creole classic',
        'Southern': 'Southern classic',
      };
      const replacement = fixes[region] || `${region} dish`;
      return `${replacement}. ${nextWord}`;
    });
  }

  // Pattern 2: Fix "Region !" at end of description (standalone incomplete phrase)
  // Example: "A rich and flavorful Louisiana !" → "A rich and flavorful Louisiana classic"
  for (const region of cuisinePatterns) {
    const regex = new RegExp(`\\b${region}\\s*!\\s*$`, 'gi');
    fixed = fixed.replace(regex, () => {
      const fixes: Record<string, string> = {
        'Louisiana': 'Louisiana classic',
        'Cajun': 'Cajun classic',
        'Creole': 'Creole classic',
        'Southern': 'Southern classic',
      };
      return fixes[region] || `${region} dish`;
    });
  }

  // Pattern 3: Fix any "! " followed by capital letter (incomplete sentence before new sentence)
  // Example: "Something incomplete ! Another sentence" → "Something incomplete. Another sentence"
  fixed = fixed.replace(/\s+!\s+([A-Z][a-z])/g, '. $1');

  // Pattern 4: Fix standalone "!" at end (remove if it seems incomplete)
  // Only remove if it's clearly incomplete (very short phrase ending with !)
  const words = fixed.split(/\s+/);
  if (words.length <= 5 && fixed.endsWith('!') && !fixed.match(/[.!?]\s*$/)) {
    // If it's a very short description ending with !, it might be incomplete
    // But we'll be conservative and only fix if it matches the region pattern above
    // (already handled by Pattern 2)
  }

  return fixed.trim();
}

/**
 * Persistence adapter: CanonicalRecipe → RecipeInsert (for DB)
 * Transforms local recipe format to Supabase-compatible structure
 */
export function toRecipeInsert(recipe: CanonicalRecipe, userId: string): RecipeInsert {
  return {
    user_id: userId,
    title: recipe.title.slice(0, 200),
    prompt: recipe.prompt.slice(0, 500),
    description: recipe.description?.slice(0, 200) || null,
    caption: recipe.caption?.slice(0, 200) || null,
    image_url: recipe.imageUrl || null,
    ingredients: recipe.ingredients.map((ing) => ({
      name: ing.name,
      amount: ing.amount,
      unit: ing.unit,
    })),
    steps: recipe.steps.map((step: string, idx: number) => ({
      step: idx + 1,
      instruction: step,
      duration: undefined,
    })),
    style: recipe.style || null,
    dietary_tags: recipe.dietaryTags,
    difficulty: recipe.difficulty || null,
    prep_time: recipe.prepTime || null,
    cook_time: recipe.cookTime || null,
    servings: recipe.servings || null,
    meal_type: recipe.mealType || null,
    spice_level: recipe.spiceLevel || null,
    course_type: recipe.courseType || null,
    custom_tags: recipe.customTags || [],
    is_public: recipe.is_public ?? false,
  };
}
