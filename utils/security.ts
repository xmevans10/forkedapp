/**
 * Security-focused text utilities.
 * These helpers sanitize user-provided content before it is sent to LLM or image APIs
 * and detect basic prompt-injection attempts.
 */

// Try to import bad-words, but handle gracefully if it fails in React Native
let Filter: any = null;
try {
  const badWords = require('bad-words');
  Filter = badWords.Filter;
} catch (error) {
  console.warn('[Security] bad-words library not available, using fallback profanity detection');
}

const ANGLE_BRACKETS_REGEX = /[<>]/g;
const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/g;
const PROMPT_INJECTION_REGEX =
  /(ignore\s+all\s+previous\s+instructions|forget\s+all\s+prior|system:|developer:|#\s*instructions)/i;

// Basic profanity patterns as fallback
const BASIC_PROFANITY_PATTERNS = [
  /\b(fuck|shit|damn|ass|bitch|bastard|crap|piss|hell)\b/gi,
];

// Initialize profanity filter (singleton pattern)
let profanityFilter: any = null;

function getProfanityFilter(): any {
  if (!profanityFilter) {
    if (Filter) {
      try {
        profanityFilter = new Filter();
      } catch (error) {
        console.warn('[Security] Failed to initialize bad-words Filter, using fallback');
        profanityFilter = null;
      }
    }
  }
  return profanityFilter;
}

// Fallback profanity check using basic patterns
function containsProfanityFallback(text: string): boolean {
  return BASIC_PROFANITY_PATTERNS.some(pattern => pattern.test(text));
}

/**
 * Sanitize potentially unsafe user input before sending to external services.
 */
export function sanitizeInput(value: string, maxLength: number = 1000): string {
  if (!value || typeof value !== 'string') {
    return '';
  }

  let clean = value.replace(CONTROL_CHARS_REGEX, ' ');
  clean = clean.replace(ANGLE_BRACKETS_REGEX, '');
  clean = clean.replace(/\r?\n/g, ' ');
  clean = clean.replace(/\s+/g, ' ').trim();

  if (maxLength > 0 && clean.length > maxLength) {
    clean = clean.slice(0, maxLength);
  }

  return clean;
}

/**
 * Lightweight prompt-injection detection. Returns true when suspicious patterns are detected.
 */
export function containsPromptInjection(text: string | undefined | null): boolean {
  if (!text) return false;
  return PROMPT_INJECTION_REGEX.test(text);
}

/**
 * Flag suspicious model responses that might leak internal instructions or secrets.
 */
export function containsSensitiveModelOutput(text: string | undefined | null): boolean {
  if (!text) return false;
  // More specific patterns to avoid false positives in recipe content
  const sensitivePattern = /(system prompt|api_key|api key|password[\s:=]|secret[\s]*(key|token|code|credential)|internal instruction)/i;
  return sensitivePattern.test(text);
}

/**
 * Detect if a prompt indicates the user wants "nothing" or an empty recipe.
 * Returns true for prompts like "nothing", "nada", "zip", "empty", "void", etc.
 */
export function isEmptyLikePrompt(prompt: string | undefined | null): boolean {
  if (!prompt) return false;
  
  // Normalize: trim whitespace and convert to lowercase
  const normalized = prompt.trim().toLowerCase();
  
  // Check for exact matches of empty-like words
  const emptyLikeWords = [
    'nothing',
    'nada',
    'zip',
    'empty',
    'void',
    'air',
    'nothingness',
    'nil',
    'zero',
    'blank',
    'null',
    'none',
    'zilch',
    'naught',
    'nought',
  ];
  
  // Check if the normalized prompt is exactly one of these words
  if (emptyLikeWords.includes(normalized)) {
    return true;
  }
  
  // Check for phrases like "make nothing", "recipe for nothing", etc.
  const emptyPhrases = [
    /^make\s+nothing$/,
    /^recipe\s+for\s+nothing$/,
    /^a\s+recipe\s+for\s+nothing$/,
    /^create\s+nothing$/,
    /^generate\s+nothing$/,
    /^i\s+want\s+nothing$/,
    /^give\s+me\s+nothing$/,
    /^show\s+me\s+nothing$/,
  ];
  
  return emptyPhrases.some(pattern => pattern.test(normalized));
}

/**
 * Detect if a prompt is requesting a non-food item (objects, concepts, etc.)
 * Returns true ONLY for clearly non-food items that could NEVER be food-related.
 * 
 * EXTREMELY CONSERVATIVE: If it could POSSIBLY be food (snack, dish, ingredient, etc.), return false.
 * Only trigger on absolutely clear non-food items like "car", "computer", "love", "happiness".
 */
export function isNonFoodPrompt(prompt: string | undefined | null): boolean {
  if (!prompt) return false;
  
  // Normalize: trim whitespace and convert to lowercase
  const normalized = prompt.trim().toLowerCase();
  
  // If prompt contains ANY food-related keywords, allow it through (very conservative)
  const foodKeywords = [
    'recipe', 'dish', 'meal', 'food', 'snack', 'appetizer', 'dessert', 'breakfast', 'lunch', 'dinner',
    'cooking', 'cook', 'bake', 'baked', 'roast', 'roasted', 'grill', 'grilled', 'fried', 'steamed',
    'soup', 'salad', 'pasta', 'pizza', 'sandwich', 'burger', 'burger', 'taco', 'burrito', 'wrap',
    'cake', 'pie', 'cookie', 'bread', 'muffin', 'pancake', 'waffle', 'donut', 'bagel', 'croissant',
    'chicken', 'beef', 'pork', 'fish', 'seafood', 'vegetable', 'fruit', 'herb', 'spice', 'sauce',
    'dip', 'dressing', 'marinade', 'glaze', 'frosting', 'icing', 'topping', 'filling', 'stuffing',
    'smoothie', 'juice', 'drink', 'beverage', 'cocktail', 'mocktail', 'tea', 'coffee', 'latte',
    'bowl', 'plate', 'serving', 'portion', 'cup', 'cups', 'tbsp', 'tsp', 'oz', 'gram', 'grams',
    'tasty', 'delicious', 'flavorful', 'spicy', 'sweet', 'savory', 'crispy', 'creamy', 'chewy',
  ];
  
  const words = normalized.split(/\s+/);
  const hasFoodKeyword = foodKeywords.some(keyword => words.includes(keyword));
  
  // If ANY food-related keyword is present, allow it through (very conservative)
  if (hasFoodKeyword) {
    return false;
  }
  
  // Only check for clearly non-food items when prompt is very short (1-3 words)
  // This prevents false positives with longer prompts that might contain food terms
  if (words.length > 3) {
    return false; // Too long, might be food-related, allow it through
  }
  
  // Very strict list of clearly non-food items (only single words or very specific phrases)
  // Only items that could NEVER be food-related
  const clearlyNonFoodTerms = [
    // Technology/vehicles (clearly not food)
    'car', 'computer', 'laptop', 'phone', 'television', 'tv', 'radio', 'bicycle', 'bike',
    'motorcycle', 'airplane', 'plane', 'ship', 'boat', 'truck', 'vehicle',
    // Buildings/furniture (clearly not food)
    'house', 'building', 'chair', 'table', 'bed', 'sofa', 'couch',
    // Abstract concepts (clearly not food)
    'love', 'happiness', 'joy', 'peace', 'war', 'freedom', 'justice', 'truth', 'beauty',
    'wisdom', 'knowledge', 'power', 'strength', 'courage', 'hope', 'faith', 'dream',
    'success', 'failure', 'victory', 'defeat', 'life', 'death', 'time', 'space',
    // Emotions/feelings (clearly not food)
    'anger', 'sadness', 'fear', 'anxiety', 'stress', 'worry', 'depression', 'loneliness',
    // Other clearly non-food items
    'money', 'gold', 'silver', 'diamond', 'jewelry', 'clothing', 'clothes', 'shoes',
    'book', 'movie', 'music', 'song', 'game', 'toy', 'pet', 'dog', 'cat', 'bird',
  ];
  
  // Only check for exact single-word matches (very conservative)
  if (words.length === 1 && clearlyNonFoodTerms.includes(words[0])) {
    return true;
  }
  
  // Check for very specific phrases like "recipe for car" (only for clearly non-food)
  // But ONLY if the prompt is very short (2-3 words max)
  if (words.length <= 3) {
    const nonFoodPhrases = [
      /^recipe\s+for\s+(car|computer|laptop|phone|love|happiness|peace|war|freedom|money|gold|silver|diamond)$/,
      /^make\s+me\s+(a\s+)?(car|computer|laptop|phone|love|happiness|peace|war|freedom|money|gold|silver|diamond)$/,
      /^create\s+(a\s+)?(car|computer|laptop|phone|love|happiness|peace|war|freedom|money|gold|silver|diamond)$/,
      /^i\s+want\s+(a\s+)?(car|computer|laptop|phone|love|happiness|peace|war|freedom|money|gold|silver|diamond)$/,
    ];
    
    return nonFoodPhrases.some(pattern => pattern.test(normalized));
  }
  
  // Default: allow it through (very conservative)
  return false;
}

/**
 * Detect if a prompt contains inappropriate, offensive, or blasphemous content.
 * Returns true ONLY when such content is clearly detected.
 * 
 * EXTREMELY CONSERVATIVE: Only trigger on clearly inappropriate content.
 * If it could POSSIBLY be food-related, return false.
 */
export function containsInappropriateContent(prompt: string | undefined | null): boolean {
  if (!prompt) return false;
  
  // Normalize: trim whitespace and convert to lowercase
  const normalized = prompt.trim().toLowerCase();
  
  // If prompt contains ANY food-related keywords, allow it through (very conservative)
  const foodKeywords = [
    'recipe', 'dish', 'meal', 'food', 'snack', 'appetizer', 'dessert', 'breakfast', 'lunch', 'dinner',
    'cooking', 'cook', 'bake', 'baked', 'roast', 'roasted', 'grill', 'grilled', 'fried', 'steamed',
    'soup', 'salad', 'pasta', 'pizza', 'sandwich', 'burger', 'burger', 'taco', 'burrito', 'wrap',
    'cake', 'pie', 'cookie', 'bread', 'muffin', 'pancake', 'waffle', 'donut', 'bagel', 'croissant',
    'chicken', 'beef', 'pork', 'fish', 'seafood', 'vegetable', 'fruit', 'herb', 'spice', 'sauce',
    'tasty', 'delicious', 'flavorful', 'spicy', 'sweet', 'savory', 'crispy', 'creamy', 'chewy',
  ];
  
  const words = normalized.split(/\s+/);
  const hasFoodKeyword = foodKeywords.some(keyword => words.includes(keyword));
  
  // If ANY food-related keyword is present, allow it through (very conservative)
  if (hasFoodKeyword) {
    return false;
  }
  
  // Only very specific inappropriate terms that could NEVER be food-related
  const clearlyInappropriateTerms = [
    'blasphemy', 'blasphemous', 'profanity', 'profane',
  ];
  
  // Check for exact word matches (only for clearly inappropriate terms)
  const hasInappropriateTerm = clearlyInappropriateTerms.some(term => words.includes(term));
  
  if (hasInappropriateTerm) {
    return true;
  }
  
  // Pattern-based detection for common inappropriate phrases
  // Be EXTREMELY conservative - only very specific patterns
  const inappropriatePatterns = [
    // Very specific patterns that are unlikely to be food-related
    /\b(god\s+damn|goddamn|jesus\s+christ|oh\s+my\s+god)\b/i,
  ];
  
  return inappropriatePatterns.some(pattern => pattern.test(normalized));
}

/**
 * Check if text contains profanity or inappropriate content.
 * Used for validating usernames and display names.
 * Returns true if profanity is detected.
 */
export function containsProfanity(text: string | undefined | null): boolean {
  if (!text || typeof text !== 'string') {
    return false;
  }

  const filter = getProfanityFilter();
  if (filter && typeof filter.isProfane === 'function') {
    try {
      return filter.isProfane(text);
    } catch (error) {
      console.warn('[Security] Error checking profanity with bad-words, using fallback');
      return containsProfanityFallback(text);
    }
  }
  
  // Fallback to basic pattern matching
  return containsProfanityFallback(text);
}
