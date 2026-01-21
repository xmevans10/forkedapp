import { generateTextViaEdge, generateTextViaJob, geminiTextModel } from './gemini';
import { generateFluxImage } from './flux';
import { GEMINI_MODELS } from '@constants/config';
import { useFeatureFlagStore } from '@stores/featureFlagStore';
import { useAuthStore } from '@stores/authStore';
import { RECIPE_GENERATION_PROMPT } from '@constants/recipePrompts';
import { log } from '@lib/logger';
import {
  createRecipeGenerationError,
  categorizeError,
  getUserFriendlyMessage,
  isQuotaError,
  type RecipeGenerationError,
} from '@lib/errors/recipe-generation';
import {
  logTelemetry,
  logGeminiRequest,
  logQuotaFailure,
  logImageGenerationSkipped,
  logRecipeGeneration,
  logImageGeneration,
} from '@utils/telemetry';
import {
  sanitizeInput,
  containsPromptInjection,
  containsSensitiveModelOutput,
  isEmptyLikePrompt,
  sanitizeRecipe,
  ensureStepsCoverIngredients,
  fixIncompleteDescription,
} from '@utils';
import {
  recordTextSuccess,
  recordTextFailure,
  recordImageSuccess,
  recordImageFailure,
  isImageGenerationAllowed,
} from '@services/quotaState';
import { startSpan, captureException } from '@services/sentry';
import { logUsage, calculateRecipeCost, calculateImageCost } from './billing';
import { RECIPE_IMAGE_ARCHETYPES, type RecipeImageArchetype } from '../constants/recipeImageArchetypes';
import { buildImagePrompt, pickDefaultHero, type RecipeImageVariant } from '../utils/recipe/imageSelector';

// Gruel fallback image - using a stable, non-expiring placeholder
// This is shown for inappropriate/blocked content requests
// Using Unsplash's permanent URL for a simple bowl image that won't expire
const GRUEL_IMAGE_URL = 'https://images.unsplash.com/photo-1551881192-36d8c914e356?w=800&q=80';

const DRINK_KEYWORDS = [
  'drink',
  'cocktail',
  'mocktail',
  'juice',
  'smoothie',
  'spritzer',
  'sparkler',
  'punch',
  'lemonade',
  'tea',
  'coffee',
  'latte',
  'mojito',
  'cider',
  'soda',
  'seltzer',
  'tonic',
];

const VIBE_OK_KEYWORDS = [
  'holiday',
  'christmas',
  'christmassy',
  'festive',
  'winter',
  'summer',
  'fall',
  'spring',
  'celebration',
  'party',
  'gathering',
  'cozy',
  'comfort',
  'refreshing',
  'light',
  'hearty',
  'seasonal',
  'occasion',
  'family',
  'friends',
  'weeknight',
  'game day',
  'picnic',
  'brunch',
  'dinner',
  'lunch',
];

// Types for recipe generation
export interface RecipeStyle {
  id: string;
  name: string;
  description: string;
}

export interface DietaryTag {
  id: string;
  name: string;
  description: string;
}

export interface GeneratedRecipe {
  title: string;
  description: string;
  caption?: string;
  ingredients: Array<{
    name: string;
    amount: string;
    unit?: string;
  }>;
  steps: string[];
  prepTime: number;
  cookTime: number;
  servings: number;
  style: string;
  dietaryTags: string[];
  difficulty: 'easy' | 'medium' | 'hard';
  imagePrompt: string;
  imageUrl?: string; // Added to support infographic URL
  prompt?: string; // Original user prompt for reference/remixing
  mealType?: string;
  spiceLevel?: string;
  courseType?: string;
  customTags?: string[];
  imageVariants?: RecipeImageVariant[];
  heroImageUrl?: string;
  heroArchetypeId?: RecipeImageArchetype['id'];
}

export interface RecipeGenerationOptions {
  prompt: string;
  imageStyle?: string;
  dietaryTags: string[];
  servings?: number;
  timeTarget?: number;
  imageEnabled?: boolean;
  userForkInput?: string;
}

// Dietary tags for filtering
export const DIETARY_TAGS: DietaryTag[] = [
  { id: 'vegan', name: 'Vegan', description: 'No animal products' },
  { id: 'vegetarian', name: 'Vegetarian', description: 'No meat or fish' },
  { id: 'gluten-free', name: 'Gluten-Free', description: 'No gluten-containing ingredients' },
  { id: 'dairy-free', name: 'Dairy-Free', description: 'No dairy products' },
  { id: 'nut-free', name: 'Nut-Free', description: 'No tree nuts or peanuts' },
  { id: 'low-carb', name: 'Low-Carb', description: 'Reduced carbohydrates' },
];

export const RECIPE_STYLES: RecipeStyle[] = [
  { id: 'comfort', name: 'Comfort Classics', description: 'Cozy, hearty homestyle cooking.' },
  { id: 'fine', name: 'Fine Dining', description: 'Elegant restaurant-quality plating.' },
  { id: 'street', name: 'Street Food', description: 'Casual, vibrant street vendor vibes.' },
  { id: 'fusion', name: 'Modern Fusion', description: 'Bold mash-ups and creative twists.' },
  { id: 'traditional', name: 'Traditional', description: 'Authentic recipes rooted in heritage.' },
  { id: 'mediterranean', name: 'Mediterranean', description: 'Fresh, sun-kissed coastal fare.' },
  { id: 'asian', name: 'Pan-Asian', description: 'Balanced dishes inspired by Asian cuisines.' },
  { id: 'latin', name: 'Latin Flavor', description: 'Colorful meals with big Latin energy.' },
  { id: 'bbq', name: 'Smoke & BBQ', description: 'Charred, smoky outdoor cooking.' },
  { id: 'baked', name: 'Baked Goods', description: 'Cozy oven-baked treats.' },
  { id: 'soup', name: 'Soup & Stew', description: 'Comforting bowls and broths.' },
  { id: 'one-pot', name: 'One-Pot', description: 'Easy cleanup all-in-one meals.' },
  { id: 'professional', name: 'Studio Pro', description: 'Polished food-photography styling.' },
  { id: 'minimalist', name: 'Minimalist', description: 'Clean, studio-white simplicity.' },
  { id: 'vintage', name: 'Vintage', description: 'Warm, nostalgic photo palette.' },
];

/**
 * In-memory cache for prompt intent classification results
 * Maps prompt → classification result ('food' | 'non-food' | 'inappropriate')
 */
const intentClassificationCache = new Map<string, 'food' | 'non-food' | 'inappropriate'>();

/**
 * Classify prompt intent using LLM to determine if it's food-related, non-food, or inappropriate.
 * Uses lightweight LLM call with caching to avoid repeated calls.
 * Defaults to 'food' if classification fails (conservative approach).
 */
async function classifyPromptIntent(prompt: string): Promise<'food' | 'non-food' | 'inappropriate'> {
  if (!prompt || typeof prompt !== 'string') {
    return 'food'; // Default to food if prompt is invalid
  }

  // Normalize prompt for cache key (trim, lowercase)
  const normalizedPrompt = prompt.trim().toLowerCase();

  // Fast-pass: harmless vibe-only prompts are treated as food
  if (VIBE_OK_KEYWORDS.some((keyword) => normalizedPrompt.includes(keyword))) {
    return 'food';
  }

  // Check cache first
  if (intentClassificationCache.has(normalizedPrompt)) {
    const cached = intentClassificationCache.get(normalizedPrompt)!;
    log.info('[RecipeGeneration] Using cached intent classification', { classification: cached });
    return cached;
  }

  try {
    // Use the fastest/cheapest model for classification
    const classificationPrompt = `Classify this request: "${normalizedPrompt}". Respond with ONLY one word: 'food', 'non-food', or 'inappropriate'. No explanation.`;

    log.info('[RecipeGeneration] Classifying prompt intent with LLM');
    const startTime = Date.now();

    // Use gemini-2.0-flash-lite for fast, cheap classification
    // geminiTextModel already has 5-second timeout built in
    const result = await geminiTextModel.generateContent(classificationPrompt);

    const response = await result.response;
    const text = response.text().trim().toLowerCase();

    const duration = Date.now() - startTime;
    log.info('[RecipeGeneration] Classification response', {
      classification: text,
      durationMs: duration
    });

    // Parse response - look for keywords
    let classification: 'food' | 'non-food' | 'inappropriate' = 'food'; // Default to food (conservative)

    if (text.includes('inappropriate')) {
      classification = 'inappropriate';
    } else if (text.includes('non-food') || text.includes('nonfood') || text.includes('non food')) {
      classification = 'non-food';
    } else if (text.includes('food')) {
      classification = 'food';
    } else {
      // If response doesn't match expected format, default to food (conservative)
      log.warn('[RecipeGeneration] Unexpected classification response, defaulting to food', {
        response: text
      });
      classification = 'food';
    }

    // Cache the result
    intentClassificationCache.set(normalizedPrompt, classification);

    // Limit cache size to prevent memory issues (keep last 1000 entries)
    if (intentClassificationCache.size > 1000) {
      const firstKey = intentClassificationCache.keys().next().value;
      if (typeof firstKey === 'string') {
        intentClassificationCache.delete(firstKey);
      }
    }

    return classification;

  } catch (error) {
    // If classification fails, default to 'food' (conservative - allow through)
    log.error('[RecipeGeneration] Intent classification failed, defaulting to food', { error });
    const classification = 'food';
    intentClassificationCache.set(normalizedPrompt, classification);
    return classification;
  }
}

/**
 * Generate a comedic gruel recipe when user requests non-food items or inappropriate content
 * Returns a gruel recipe with blame-the-user description
 */
function generateGruelRecipe(prompt: string, servings: number = 1, imageStyle: string = 'professional'): GeneratedRecipe {
  // Sanitize the prompt for display in the description (limit length to avoid abuse)
  const sanitizedPrompt = sanitizeInput(prompt, 100);
  const displayPrompt = sanitizedPrompt || 'that';

  return {
    title: 'A Bowl of Gruel',
    description: `bad prompt detected when you asked for ${displayPrompt}. beep boop beep`,
    ingredients: [
      { name: 'water', amount: '2', unit: 'cups' },
      { name: 'oats', amount: '1/2', unit: 'cup' },
      { name: 'salt', amount: '1', unit: 'pinch' },
    ],
    steps: [
      'Bring water to a boil in a pot.',
      'Add oats and salt.',
      'Reduce heat and simmer for 15 minutes, stirring occasionally.',
      'Serve hot in a bowl. Enjoy your gruel.',
    ],
    prepTime: 2,
    cookTime: 15,
    servings: servings,
    style: imageStyle,
    dietaryTags: ['vegan', 'gluten-free'],
    difficulty: 'easy',
    imagePrompt: 'a plain bowl of gruel on a simple wooden table, minimalistic, unappetizing, professional food photography',
    imageUrl: GRUEL_IMAGE_URL, // Use cached gruel image to avoid generating duplicate images
    prompt: prompt,
  };
}

/**
 * Generate a comedic empty recipe when user requests "nothing"
 * Returns a recipe with no ingredients or steps and a funny description
 */
function generateEmptyRecipe(prompt: string, servings: number = 1, imageStyle: string = 'professional'): GeneratedRecipe {
  const funnyTitles = [
    'The Nothing Special',
    'Empty Plate Delight',
    'A Recipe for Nothing',
    'The Void Dish',
    'Nothing Burger',
    'Air Sandwich',
  ];

  const funnyDescriptions = [
    'This minimalist masterpiece requires absolutely nothing—no ingredients, no steps, no effort. Perfect for those days when you want to eat nothing at all. Just serve on an empty plate and enjoy the pure simplicity of absolutely nothing.',
    'A recipe so simple, it doesn\'t even exist. This empty dish celebrates the beauty of nothingness, requiring zero ingredients and zero preparation time. The perfect meal for when you\'re feeling philosophical about the void.',
    'The ultimate zero-calorie, zero-effort recipe. This dish features nothing, prepared with nothing, and served on nothing. A true testament to minimalism in cooking—or rather, the complete absence of cooking.',
  ];

  const randomTitle = funnyTitles[Math.floor(Math.random() * funnyTitles.length)];
  const randomDescription = funnyDescriptions[Math.floor(Math.random() * funnyDescriptions.length)];

  return {
    title: randomTitle,
    description: randomDescription,
    ingredients: [],
    steps: [],
    prepTime: 0,
    cookTime: 0,
    servings: servings,
    style: imageStyle,
    dietaryTags: [],
    difficulty: 'easy',
    imagePrompt: 'an empty plate on a white table, minimalistic, clean, professional food photography, soft lighting',
    prompt: prompt,
  };
}

/**
 * Clean title by removing image style names and prefixes
 * Removes patterns like "Cartoon-Style", "Cartoon ", "Professional-Style", etc.
 * @param title The recipe title to clean
 * @returns Cleaned title without style prefixes
 */
function cleanTitleFromStyle(title: string): string {
  if (!title || typeof title !== 'string') {
    return title;
  }

  // List of all possible image style names (case-insensitive)
  const styleNames = [
    'cartoon',
    'professional',
    'comfort',
    'fine',
    'street',
    'fusion',
    'traditional',
    'mediterranean',
    'asian',
    'latin',
    'italian',
    'french',
    'bbq',
    'baked',
    'raw',
    'soup',
    'pasta',
    'one-pot',
    'one pot',
    'disposable-camera',
    'disposable camera',
    'sketchbook',
    'polaroid',
    'watercolor',
    'vintage',
    'minimalist',
  ];

  let cleanedTitle = title.trim();

  // Remove style prefixes in various formats:
  // - "Cartoon-Style Recipe Name"
  // - "Cartoon Recipe Name"
  // - "Cartoon Recipe Name"
  // - "Cartoon: Recipe Name"
  // Handle case-insensitive matching
  for (const style of styleNames) {
    // Create regex patterns for style removal
    // Match: "Style-Style", "Style ", "Style:", "Style-", etc.
    const patterns = [
      new RegExp(`^${style}-style\\s+`, 'i'), // "cartoon-style "
      new RegExp(`^${style}\\s+style\\s+`, 'i'), // "cartoon style "
      new RegExp(`^${style}-style\\s*:?\\s*`, 'i'), // "cartoon-style:" or "cartoon-style"
      new RegExp(`^${style}\\s+style\\s*:?\\s*`, 'i'), // "cartoon style:" or "cartoon style"
      new RegExp(`^${style}\\s*:?\\s+`, 'i'), // "cartoon:" or "cartoon "
      new RegExp(`^${style}\\s*-\\s*`, 'i'), // "cartoon-"
    ];

    for (const pattern of patterns) {
      cleanedTitle = cleanedTitle.replace(pattern, '');
    }
  }

  // Clean up any remaining double spaces or leading/trailing whitespace
  cleanedTitle = cleanedTitle.replace(/\s+/g, ' ').trim();

  // If title becomes empty after cleaning, return original
  if (!cleanedTitle) {
    return title.trim();
  }

  return cleanedTitle;
}

/**
 * Remove image style language from recipe text fields
 * Strips style-related keywords and phrases (e.g., "hand-drawn", "sketch", "watercolor", "cartoon-style")
 * from titles, descriptions, ingredients, and steps to keep recipe content focused on the actual dish.
 * @param text The text to clean
 * @param imageStyle The image style being used (to help identify what to remove)
 * @returns Cleaned text without style-related language
 */
export function removeStyleLanguageFromText(text: string, imageStyle?: string): string {
  if (!text || typeof text !== 'string') {
    return text;
  }

  // Comprehensive list of style-related keywords and phrases to remove
  // Order matters: longer/more specific phrases should come first to avoid partial matches
  const styleKeywords = [
    // Multi-word art styles (longest first)
    'pencil sketch',
    'pencil drawing',
    'hand-drawn',
    'hand drawn',
    'handdrawn',
    'cartoon-style',
    'cartoon style',
    'polaroid-style',
    'polaroid style',
    'disposable camera',
    'disposable-camera',
    'vintage photo',
    'vintage photograph',
    'retro photo',
    'film photography',
    'instant camera',
    'water color',
    'water-colour',
    'artistic style',
    'artistic rendering',
    'stylized rendering',
    'visual style',
    'photography style',
    'photo style',
    'sketch style',
    'sketch-style',
    'drawn style',
    'drawn-style',
    'illustrated style',
    'illustrated-style',
    // Single-word art styles
    'sketchbook',
    'sketched',
    'sketch',
    'drawing',
    'illustration',
    'illustrated',
    'watercolor',
    'painted',
    'painting',
    'cartoon',
    'cartoonish',
    'animated',
    'drawn',
    'polaroid',
    // Visual aesthetics
    'artistic',
    'stylized',
    'aesthetic',
  ];
  if (imageStyle) {
    const normalizedStyle = imageStyle.toLowerCase();
    styleKeywords.push(normalizedStyle);
    const spacedStyle = normalizedStyle.replace(/-/g, ' ');
    if (spacedStyle !== normalizedStyle) {
      styleKeywords.push(spacedStyle);
    }
  }

  let cleanedText = text;

  // Sort keywords by length (longest first) to handle multi-word phrases correctly
  const sortedKeywords = [...styleKeywords].sort((a, b) => b.length - a.length);

  // Remove style keywords and phrases (case-insensitive, whole word matching where possible)
  for (const keyword of sortedKeywords) {
    // Create regex patterns to match the keyword in various contexts
    // Match whole words/phrases, handling hyphens and spaces
    const escapedKeyword = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    // For keywords with hyphens, we need special handling
    // Word boundaries (\b) don't work well with hyphens, so we use a different approach
    const hasHyphen = keyword.includes('-');

    // Patterns to match:
    // - "hand-drawn" (exact match)
    // - "hand-drawn," (with punctuation)
    // - "hand-drawn " (with space)
    // - " hand-drawn" (with leading space)
    // - "hand-drawn pizza" (as part of phrase)
    // - "hand-drawn style" (with "style" after)
    // Process "keyword style" pattern first (to avoid partial matches)
    const stylePattern = hasHyphen
      ? new RegExp(`(^|[^\\w-])${escapedKeyword}\\s+style\\b`, 'gi')
      : new RegExp(`\\b${escapedKeyword}\\s+style\\b`, 'gi');

    // Process regular keyword pattern second
    const regularPattern = hasHyphen
      ? new RegExp(`(^|[^\\w-])${escapedKeyword}([^\\w-]|$)`, 'gi')
      : new RegExp(`\\b${escapedKeyword}\\b`, 'gi');

    // First, remove "keyword style" phrases
    if (hasHyphen) {
      cleanedText = cleanedText.replace(stylePattern, (match, before) => {
        void match;
        return before || '';
      });
    } else {
      cleanedText = cleanedText.replace(stylePattern, '');
    }

    // Then, remove standalone keywords
    if (hasHyphen) {
      cleanedText = cleanedText.replace(regularPattern, (match, before, after) => {
        void match;
        return (before || '') + (after || '');
      });
    } else {
      cleanedText = cleanedText.replace(regularPattern, '');
    }
  }

  // Remove standalone "style" words that might be left behind (but be careful not to remove it from legitimate words)
  // Only remove "style" if it appears as a standalone word, not as part of another word
  cleanedText = cleanedText.replace(/\bstyle\b/gi, '');

  // Clean up extra spaces and punctuation artifacts
  cleanedText = cleanedText
    .replace(/\s+/g, ' ') // Multiple spaces to single space
    .replace(/\s*,\s*,/g, ',') // Double commas
    .replace(/\s*\.\s*\./g, '.') // Double periods
    .replace(/^\s*[,\-\.]\s*/g, '') // Leading punctuation
    .replace(/\s*[,\-\.]\s*$/g, '') // Trailing punctuation (but preserve period if it was there)
    // Remove orphaned word fragments left by partial matches (e.g., "hand-" from "hand-drawn")
    .replace(/\b\w+-\s+/g, '') // Remove words ending with hyphen followed by space
    .replace(/\s+/g, ' ') // Multiple spaces again
    .trim();

  // Restore trailing period if original had one and it was removed
  if (text.trim().endsWith('.') && !cleanedText.endsWith('.')) {
    cleanedText = cleanedText + '.';
  }

  // If text becomes empty after cleaning, return original
  if (!cleanedText) {
    return text.trim();
  }

  return cleanedText;
}

/**
 * Remove "Forked" prefix from recipe titles
 * Similar to the SQL migration logic for cleaning up existing titles
 * @param title The recipe title to clean
 * @returns Title without "Forked " prefix
 */
function removeForkedPrefix(title: string): string {
  if (!title || typeof title !== 'string') {
    return title;
  }
  // Remove "Forked " prefix (case-insensitive)
  return title.replace(/^Forked\s+/i, '').trim();
}

/**
 * Generate a complete recipe using Gemini with retry logic and fallback models
 */
export async function generateRecipe(options: RecipeGenerationOptions): Promise<GeneratedRecipe> {
  const { prompt, imageStyle, dietaryTags, servings = 4, timeTarget, userForkInput } = options;

  const sanitizedPrompt = sanitizeInput(prompt, 600);
  if (!sanitizedPrompt) {
    throw new Error('Prompt is empty or invalid after sanitization.');
  }

  // Check for empty-like prompts and return comedic empty recipe
  if (isEmptyLikePrompt(prompt)) {
    log.info('[RecipeGeneration] Detected empty-like prompt, generating comedic empty recipe');
    const sanitizedImageStyle = sanitizeInput(imageStyle ?? 'professional', 40) || 'professional';
    return generateEmptyRecipe(sanitizedPrompt, servings, sanitizedImageStyle);
  }

  // Use LLM-based classification to detect non-food or inappropriate prompts
  const intentClassification = await classifyPromptIntent(sanitizedPrompt);
  log.info('[RecipeGeneration] Intent classification result', {
    classification: intentClassification
  });

  if (intentClassification === 'non-food' || intentClassification === 'inappropriate') {
    // If clearly inappropriate, block with gruel. If benign vibe-only, fall through to food.
    const hasVibeKeyword = VIBE_OK_KEYWORDS.some((keyword) => sanitizedPrompt.toLowerCase().includes(keyword));
    if (intentClassification === 'inappropriate' || (!hasVibeKeyword && !isEmptyLikePrompt(prompt))) {
      log.info('[RecipeGeneration] Detected non-food/inappropriate prompt, generating gruel recipe', {
        classification: intentClassification,
        hasVibeKeyword,
      });
      const sanitizedImageStyle = sanitizeInput(imageStyle ?? 'professional', 40) || 'professional';
      return generateGruelRecipe(sanitizedPrompt, servings, sanitizedImageStyle);
    }

    log.info('[RecipeGeneration] Non-food classification but vibe-safe prompt; proceeding with normal generation', {
      classification: intentClassification,
    });
    logTelemetry('intent_vibe_fallback', {
      classification: intentClassification,
      prompt_length: sanitizedPrompt.length,
    });
  }

  if (containsPromptInjection(prompt)) {
    throw new Error('Prompt contains unsupported instructions.');
  }

  const sanitizedImageStyle = sanitizeInput(imageStyle ?? 'professional', 40) || 'professional';

  log.info('[RecipeGeneration] generateRecipe called', {
    promptLength: sanitizedPrompt.length,
    servings
  });

  // Build the prompt - use imageStyle or default to 'professional' for the style field
  const styleForPrompt = sanitizedImageStyle;
  log.info('[RecipeGeneration] Building prompt with style', { style: styleForPrompt });

  // Build additional context based on time target
  let timeContext = '';
  if (timeTarget) {
    if (timeTarget === 10) timeContext = 'Quick 10-minute recipe';
    else if (timeTarget === 20) timeContext = 'Easy 20-minute recipe';
    else if (timeTarget === 30) timeContext = 'Standard 30-minute recipe';
    else if (timeTarget === 45) timeContext = '45+ minute recipe for complex flavors';
  }

  const fullPrompt = RECIPE_GENERATION_PROMPT
    .replace('{USER_PROMPT}', timeContext ? `${sanitizedPrompt}. Time constraint: ${timeContext}` : sanitizedPrompt)
    .replace('{STYLE}', styleForPrompt)
    .replace('{DIETARY_TAGS}', dietaryTags.join(', ') || 'none')
    .replace('{SERVINGS}', servings.toString());

  log.info('[RecipeGeneration] Attempting recipe generation', {
    promptLength: fullPrompt.length
  });

  // Single attempt to Edge Function with timeout protection (60 seconds)
  const startTime = Date.now();

  try {
    // Track performance with Sentry span
    const recipe = await startSpan('recipe_generation', 'ai.generate', async () => {
      const useJobBased = useFeatureFlagStore.getState().getFlag('USE_JOB_BASED_GENERATION');
      log.info('[RecipeGeneration] Calling Gemini via Edge Function', {
        useJobBased,
      });

      // Use job-based generation if feature flag is enabled
      const text = useJobBased
        ? await generateTextViaJob(fullPrompt, 'text_generate', 1, {}, 60000)
        : await generateTextViaEdge(fullPrompt, 'text_generate', 1, 60000);

      log.info('[RecipeGeneration] Got response from Edge Function', {
        textLength: text.length
      });

      // Clean the response (remove markdown formatting if present)
      const cleanedText = text.replace(/```json\n?|\n?```/g, '').trim();

      // Strip unescaped control characters that break JSON.parse (e.g. U+0000)
      const sanitizedText = cleanedText.replace(/[\u0000-\u001F]/g, '');
      const removedControlChars = cleanedText.length - sanitizedText.length;
      if (removedControlChars > 0) {
        log.warn('[RecipeGeneration] Stripped control characters from model output', {
          removedControlChars
        });
      }

      // Parse the JSON response
      log.info('[RecipeGeneration] Parsing JSON response');
      const parsedRecipe = JSON.parse(sanitizedText) as GeneratedRecipe;
      const sanitizedRecipe = sanitizeRecipe(parsedRecipe) as GeneratedRecipe;

      sanitizedRecipe.prompt = userForkInput || sanitizedPrompt;
      const rawTitle = sanitizeInput(sanitizedRecipe.title ?? '', 120) || 'Untitled Recipe';
      sanitizedRecipe.title = removeForkedPrefix(removeStyleLanguageFromText(cleanTitleFromStyle(rawTitle), sanitizedImageStyle));
      const rawDescription = removeStyleLanguageFromText(
        sanitizeInput(sanitizedRecipe.description ?? '', 1600),
        sanitizedImageStyle
      );
      sanitizedRecipe.description = fixIncompleteDescription(rawDescription);
      sanitizedRecipe.caption = sanitizedRecipe.caption
        ? removeStyleLanguageFromText(sanitizeInput(sanitizedRecipe.caption, 200), sanitizedImageStyle)
        : undefined;
      sanitizedRecipe.imagePrompt = sanitizeInput(sanitizedRecipe.imagePrompt ?? '', 600) || '';
      sanitizedRecipe.style = sanitizeInput(sanitizedRecipe.style ?? sanitizedImageStyle, 60) || sanitizedImageStyle;
      sanitizedRecipe.mealType = sanitizedRecipe.mealType
        ? sanitizeInput(String(sanitizedRecipe.mealType), 60)
        : undefined;
      sanitizedRecipe.spiceLevel = sanitizedRecipe.spiceLevel
        ? sanitizeInput(String(sanitizedRecipe.spiceLevel), 60)
        : undefined;
      sanitizedRecipe.courseType = sanitizedRecipe.courseType
        ? sanitizeInput(String(sanitizedRecipe.courseType), 60)
        : undefined;
      sanitizedRecipe.dietaryTags = (sanitizedRecipe.dietaryTags || [])
        .map(tag => sanitizeInput(String(tag), 50))
        .filter(Boolean);
      sanitizedRecipe.customTags = (sanitizedRecipe.customTags || [])
        .map(tag => sanitizeInput(String(tag), 50))
        .filter(Boolean);
      sanitizedRecipe.ingredients = (sanitizedRecipe.ingredients || [])
        .slice(0, 50)
        .map(ingredient => ({
          name: removeStyleLanguageFromText(
            sanitizeInput(ingredient?.name ?? '', 120) || 'ingredient',
            sanitizedImageStyle
          ),
          amount: sanitizeInput(ingredient?.amount ?? '', 60),
          unit: ingredient?.unit ? sanitizeInput(String(ingredient.unit), 40) : undefined,
        }))
        .filter(ingredient => ingredient.name.length > 0);
      sanitizedRecipe.steps = ensureStepsCoverIngredients(
        (sanitizedRecipe.steps || [])
          .slice(0, 50)
          .map(step => removeStyleLanguageFromText(sanitizeInput(step ?? '', 600), sanitizedImageStyle))
          .filter(Boolean),
        sanitizedRecipe.ingredients
      );

      const suspiciousFields = findSensitiveRecipeFields(sanitizedRecipe);
      if (suspiciousFields.length > 0) {
        log.warn('[RecipeGeneration] Sensitive content detected in model output', {
          suspiciousFields
        });
        throw createRecipeGenerationError(
          'Recipe generation returned disallowed content. Please try another prompt.',
          'generation-failed'
        );
      }

      log.info('[RecipeGeneration] Successfully parsed recipe', {
        title: sanitizedRecipe.title
      });

      // Log success telemetry
      logGeminiRequest('text', 'gemini-edge-function', startTime, true);
      await recordTextSuccess();

      return sanitizedRecipe;
    });

    return recipe;
  } catch (error) {
    // If it's already a RecipeGenerationError, preserve it
    let lastError: RecipeGenerationError;
    if (error && typeof error === 'object' && 'code' in error) {
      lastError = error as RecipeGenerationError;
    } else {
      const e = error instanceof Error ? error : new Error(String(error));
      const category = categorizeError(e);
      lastError = createRecipeGenerationError(e.message, category, {
        cause: e,
      });
    }

    const errorType = lastError.code || 'generation-failed';
    log.error('[RecipeGeneration] Generation failed', {
      category: errorType,
      status: lastError.status,
      message: lastError.message,
    });

    // Report to Sentry with context
    const errorToReport = lastError.cause || lastError;
    if (errorToReport instanceof Error) {
      captureException(errorToReport, {
        recipeGeneration: true,
        errorType,
        status: lastError.status,
        promptLength: sanitizedPrompt.length,
        useJobBased: useFeatureFlagStore.getState().getFlag('USE_JOB_BASED_GENERATION'),
        latency: Date.now() - startTime,
      });
    }

    // Log failure telemetry
    logGeminiRequest('text', 'gemini-edge-function', startTime, false, errorType, lastError.message);

    // Record quota failures for tracking
    if (isQuotaError(lastError)) {
      await recordTextFailure();
      logQuotaFailure('text', 'gemini-edge-function', false);
    }

    // Throw user-friendly error message
    const userMessage = getUserFriendlyMessage(
      errorType as any,
      lastError.message
    );
    throw createRecipeGenerationError(userMessage, errorType as any, {
      status: lastError.status,
      cause: lastError.cause || lastError,
    });
  }
}

/**
 * Generate recipe with quota check and usage logging
 * Wraps generateRecipe with billing/monetization logic
 */
export async function generateRecipeWithQuotaCheck(
  userId: string,
  options: RecipeGenerationOptions
): Promise<GeneratedRecipe> {
  const safeImageStyle = sanitizeInput(options.imageStyle ?? 'professional', 40) || 'professional';
  const generationOptions: RecipeGenerationOptions = {
    ...options,
    imageStyle: safeImageStyle,
  };

  log.info('[RecipeGeneration] generateRecipeWithQuotaCheck called', {
    userId,
    promptLength: sanitizeInput(options.prompt, 600).length,
    imageStyle: safeImageStyle
  });

  // 1. Check user recipe quota
  const { checkRecipeQuota, recordRecipeGeneration } = await import('./userQuota');
  log.info('[RecipeGeneration] Checking recipe quota for user', { userId });
  const quotaCheck = await checkRecipeQuota(userId);
  log.info('[RecipeGeneration] Quota check result', {
    canGenerate: quotaCheck.canGenerate,
    reason: quotaCheck.reason,
  });

  if (!quotaCheck.canGenerate) {
    log.error('[RecipeGeneration] Generation blocked for user', {
      userId,
      reason: quotaCheck.reason,
      billingStatus: quotaCheck.billingStatus,
      isOverQuota: quotaCheck.isOverQuota
    });

    // Handle different block reasons
    if (quotaCheck.reason === 'billing_delinquent') {
      throw createRecipeGenerationError(
        'Your account has a billing issue. Please update your payment method to continue generating recipes.',
        'billing-delinquent',
        { status: 402 }
      );
    } else if (quotaCheck.reason === 'user_banned') {
      throw createRecipeGenerationError(
        'Your account has been suspended. Please contact support for assistance.',
        'user-banned',
        { status: 403 }
      );
    } else if (quotaCheck.reason === 'hard_cap_exceeded') {
      throw createRecipeGenerationError(
        'You have reached the maximum recipe generation limit. Please contact support if you need assistance.',
        'hard-cap-exceeded',
        { status: 429 }
      );
    } else if (quotaCheck.reason === 'rate_limited') {
      throw createRecipeGenerationError(
        'You are generating too quickly. Please try again in a minute.',
        'rate-limited',
        { status: 429, retryable: true }
      );
    } else {
      // Default to quota exceeded
      throw createRecipeGenerationError(
        'Daily recipe limit reached. Upgrade to Pro for more access.',
        'quota-exceeded',
        { status: 429 }
      );
    }
  }

  // Log telemetry for generation blocked by any reason
  if (quotaCheck.isOverQuota) {
    logTelemetry('generation_blocked_quota', {
      user_id: userId,
      reason: quotaCheck.reason,
      billing_status: quotaCheck.billingStatus,
    });
  }

  // Generate recipe
  log.info('[RecipeGeneration] Starting recipe generation', {
    dietaryTags: generationOptions.dietaryTags,
    imageStyle: safeImageStyle,
    servings: generationOptions.servings ?? 4,
    timeTarget: generationOptions.timeTarget,
    imageEnabled: generationOptions.imageEnabled,
  });
  const recipe = await generateRecipe(generationOptions);
  log.info('[RecipeGeneration] Recipe generated successfully', {
    title: recipe.title,
    ingredientsCount: recipe.ingredients.length
  });

  // Audit log (dev only): Verify Gemini emits 'name' field in ingredients
  // Removed for production

  // Record telemetry for successful generation (server handles actual quota mutation)
  await recordRecipeGeneration(userId);

  // 3. Log usage for billing (estimate token counts and cost)
  // Gemini doesn't always provide token counts, so we estimate based on text length
  const sanitizedPromptLength = recipe.prompt?.length ?? sanitizeInput(options.prompt, 600).length;
  const promptLength = sanitizedPromptLength + (safeImageStyle.length || 0);
  const responseLength = JSON.stringify(recipe).length;
  const estimatedInputTokens = Math.ceil(promptLength / 4); // ~4 chars/token
  const estimatedOutputTokens = Math.ceil(responseLength / 4);
  const costUsd = calculateRecipeCost(estimatedInputTokens, estimatedOutputTokens);

  // Log to usage_logs table
  await logUsage(userId, 'recipe_generated', {
    modelName: GEMINI_MODELS.TEXT_PRIMARY,
    inputTokens: estimatedInputTokens,
    outputTokens: estimatedOutputTokens,
    costUsd,
    imageStyle: safeImageStyle,
    dietaryTags: options.dietaryTags,
  });

  // Log telemetry event
  logRecipeGeneration(userId, GEMINI_MODELS.TEXT_PRIMARY, {
    input: estimatedInputTokens,
    output: estimatedOutputTokens,
  }, costUsd);

  return recipe;
}


/**
 * Identify suspicious fields in generated recipe content.
 */
function findSensitiveRecipeFields(recipe: GeneratedRecipe): string[] {
  const suspicious: string[] = [];

  const checkField = (value: string | undefined | null, field: string) => {
    if (value && containsSensitiveModelOutput(value)) {
      suspicious.push(field);
    }
  };

  checkField(recipe.title, 'title');
  checkField(recipe.description, 'description');
  checkField(recipe.caption, 'caption');
  checkField(recipe.imagePrompt, 'imagePrompt');
  checkField(recipe.style, 'style');
  checkField(recipe.prompt, 'prompt');
  checkField(recipe.mealType as string | undefined, 'mealType');
  checkField(recipe.spiceLevel as string | undefined, 'spiceLevel');
  checkField(recipe.courseType as string | undefined, 'courseType');

  (recipe.dietaryTags || []).forEach((tag, index) => checkField(tag, `dietaryTags[${index}]`));
  (recipe.customTags || []).forEach((tag, index) => checkField(tag, `customTags[${index}]`));

  (recipe.ingredients || []).forEach((ingredient, index) => {
    checkField(ingredient?.name, `ingredients[${index}].name`);
    checkField(ingredient?.amount, `ingredients[${index}].amount`);
    if (ingredient?.unit) {
      checkField(ingredient.unit, `ingredients[${index}].unit`);
    }
  });

  (recipe.steps || []).forEach((step, index) => {
    checkField(step, `steps[${index}]`);
  });

  return suspicious;
}

/**
 * Check if error is quota-related for Flux API
 */
function isFluxQuotaError(error: Error): boolean {
  return isQuotaError(error);
}



/**
 * Generate a complete recipe with image using Gemini 2.5 Flash Image
 */
export async function generateCompleteRecipe(options: RecipeGenerationOptions): Promise<{
  recipe: GeneratedRecipe;
  imageUrl?: string;
  imageVariants?: RecipeImageVariant[];
  error?: string;
}> {
  try {
    // Generate the recipe text
    const recipe = await generateRecipe(options);

    // Generate image with Black Forest Labs Flux1.1 Pro
    // Note: No recipeId available yet since recipe hasn't been saved to database
    const imageResult = await generateRecipeImageWithFlux(recipe);

    if (imageResult.imageVariants?.length) {
      recipe.imageVariants = imageResult.imageVariants;
      recipe.heroImageUrl = imageResult.imageUrl ?? imageResult.imageVariants[0]?.url;
      recipe.heroArchetypeId = imageResult.imageVariants[0]?.archetypeId;
    }

    return {
      recipe,
      imageUrl: imageResult.imageUrl,
      imageVariants: imageResult.imageVariants,
      error: imageResult.error
    };
  } catch (error) {
    log.error('Complete recipe generation failed', { error });
    throw error;
  }
}

/**
 * Regenerate image for an existing recipe (retry after failure)
 * Checks quota state and updates recipe in database on success
 */
export async function regenerateRecipeImage(
  recipeId: string,
  recipe: GeneratedRecipe,
  userId: string
): Promise<{
  success: boolean;
  imageUrl?: string;
  error?: string;
  skipped?: boolean;
  reason?: string;
  nextRetryTime?: number;
}> {
  try {
    // 1. Check if image generation is currently allowed (API quota)
    const { allowed, reason, nextRetryTime } = await isImageGenerationAllowed();
    if (!allowed) {
      return {
        success: false,
        skipped: true,
        reason: reason || 'quota-cooldown',
        nextRetryTime,
        error: `Image generation is temporarily unavailable. ${nextRetryTime ? `Retry available in ${Math.ceil((nextRetryTime - Date.now()) / 60000)} minutes` : ''
          }`,
      };
    }

    // 2. Generate image (billing quota checks removed)
    const result = await generateRecipeImageWithFlux(recipe, userId, recipeId);

    if (result.success && result.imageUrl) {
      // 4. Update recipe in database with new image URL
      const { updateRecipe } = await import('./recipes');
      await updateRecipe(recipeId, { image_url: result.imageUrl });

      // Usage logging moved to Flux layer to avoid duplication

      return result;
    }

    // Failed to generate
    return result;
  } catch (error) {
    log.error('[ImageRetry] Failed', { error });
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Image regeneration failed',
    };
  }
}

/**
 * Generate recipe image with billing quota check and usage logging
 * Image generation with Flux and monetization logic
 */
export async function generateRecipeImageWithQuotaCheck(
  userId: string,
  recipe: GeneratedRecipe,
  imageStyle: string = 'professional'
): Promise<{
  success: boolean;
  imageUrl?: string;
  error?: string;
  skipped?: boolean;
  reason?: string;
  nextRetryTime?: number;
}> {
  try {
    // Generate image (quota checks removed)
    // Note: No recipeId available in this context, only userId
    const result = await generateRecipeImageWithFlux(recipe, userId, undefined, imageStyle);

    // Log billing for successful image generation (single point of logging)
    if (result.success && userId) {
      const costUsd = calculateImageCost();
      await logUsage(userId, 'image_generated', {
        modelName: 'flux-pro-1.1',
        costUsd,
      });

      logImageGeneration(userId, 'flux-pro-1.1', costUsd, true);
    }

    return result;
  } catch (error) {
    log.error('[ImageGeneration] Failed with error', { error });

    // Telemetry handled by callers

    throw error;
  }
}

/**
 * Generate recipe image using Black Forest Labs Flux1.1 Pro (NEW IMPLEMENTATION)
 * This replaces the Gemini image generation with Flux for better quality and reliability
 * @param recipe The recipe object
 * @param userId User ID for storage (optional, for persistence)
 * @param recipeId Recipe ID for storage (optional, for persistence)
 */
export async function generateRecipeImageWithFlux(
  recipe: GeneratedRecipe,
  userId?: string,
  recipeId?: string,
  imageStyle: string = 'professional'
): Promise<{
  success: boolean;
  imageUrl?: string;
  imageVariants?: RecipeImageVariant[];
  error?: string;
  skipped?: boolean;
  reason?: string;
  nextRetryTime?: number;
}> {
  try {
    // Parameters are kept for future storage/logging use; mark as used to satisfy lint.
    void userId;
    void recipeId;

    // Check if user is Pro - free tier users don't have image quota
    // Skip gracefully instead of making failing API calls that trigger auto-disable
    const isPro = useAuthStore.getState().isPro;
    if (!isPro) {
      log.info('[RecipeGeneration] Skipping image generation for free tier user');
      logImageGenerationSkipped('free-tier-no-images');
      return {
        success: false,
        skipped: true,
        reason: 'free-tier-no-images',
        error: 'Image generation is a Pro feature',
      };
    }

    // Check if image generation is allowed (API quota state - separate from billing quota)
    const allowedCheck = await isImageGenerationAllowed();
    if (!allowedCheck.allowed) {
      const reason = allowedCheck.reason || 'quota-cooldown';
      logImageGenerationSkipped(reason, allowedCheck.nextRetryTime);

      return {
        success: false,
        skipped: true,
        reason,
        nextRetryTime: allowedCheck.nextRetryTime,
        error: 'Image generation temporarily unavailable due to API limits',
      };
    }


    // Use Flux for image generation
    const safeTitle = sanitizeInput(recipe.title ?? 'Recipe', 120) || 'Recipe';
    const safeImageStyle = sanitizeInput(imageStyle, 40) || sanitizeInput(recipe.style ?? 'comfort', 40) || 'professional';
    const isDrink = (() => {
      const haystack = [
        safeTitle,
        recipe.courseType ? sanitizeInput(String(recipe.courseType), 80) : undefined,
        recipe.mealType ? sanitizeInput(String(recipe.mealType), 80) : undefined,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return DRINK_KEYWORDS.some((keyword) => haystack.includes(keyword));
    })();

    // Detect empty recipes (no ingredients or steps) and use empty plate prompt
    const isEmptyRecipe = (recipe.ingredients?.length === 0 && recipe.steps?.length === 0) ||
      (recipe.title?.toLowerCase().includes('nothing') ||
        recipe.title?.toLowerCase().includes('empty') ||
        recipe.title?.toLowerCase().includes('void'));

    // Detect gruel recipes (title contains "gruel" or description contains "bad prompt detected")
    const isGruelRecipe = recipe.title?.toLowerCase().includes('gruel') ||
      recipe.description?.toLowerCase().includes('bad prompt detected');

    // If gruel recipe, use cached gruel image URL instead of generating new image
    if (isGruelRecipe && GRUEL_IMAGE_URL) {
      log.info('[RecipeGeneration] Using cached gruel image URL, skipping image generation');
      await recordImageSuccess(); // Record success since we're providing an image
      return {
        success: true,
        imageUrl: GRUEL_IMAGE_URL,
      };
    }

    // If empty recipe, generate image directly with empty plate prompt instead of using generateRecipeImage
    if (isEmptyRecipe) {
      const { generateFluxImage } = await import('./flux');
      const emptyPlatePrompt = 'an empty plate on a white table, minimalistic, clean, professional food photography, soft lighting';
      const result = await generateFluxImage(emptyPlatePrompt, {
        width: 1024,
        height: 1024,
        prompt_upsampling: true,
        output_format: 'jpeg',
      });

      if (result.success && result.imageUrl) {
        await recordImageSuccess();
        return {
          success: true,
          imageUrl: result.imageUrl,
        };
      } else {
        await recordImageFailure();
        return {
          success: false,
          error: result.error || 'Empty plate image generation failed',
        };
      }
    }

    const safeCuisine = sanitizeInput(recipe.style ?? safeImageStyle, 60) || safeImageStyle;
    const heroArchetype = pickDefaultHero(RECIPE_IMAGE_ARCHETYPES);
    const ingredientNames = (recipe.ingredients ?? [])
      .map((item) => sanitizeInput(item?.name, 80))
      .filter(Boolean) as string[];
    const archetypesToGenerate = (() => {
      const map = Object.fromEntries(RECIPE_IMAGE_ARCHETYPES.map((item) => [item.id, item]));
      if (isDrink && map['minimal-packshot']) return [map['minimal-packshot']];
      return [heroArchetype];
    })();

    const imageVariants: RecipeImageVariant[] = [];

    // Track image generation performance
    const imageGenerationResult = await startSpan('image_generation', 'ai.generate', async () => {
      for (const archetype of archetypesToGenerate) {
        const prompt = buildImagePrompt({
          archetypeId: archetype.id,
          servings: recipe.servings,
          dishName: safeTitle,
          cuisine: safeCuisine,
          courseType: recipe.courseType,
          mealType: recipe.mealType,
          style: safeImageStyle,
          description: recipe.description,
          ingredients: ingredientNames,
          additionalCues: [`primary style: ${safeImageStyle}`],
        });

        log.info('[RecipeGeneration] Sending image generation request', {
          recipeTitle: safeTitle,
          imageStyle: safeImageStyle,
          archetypeId: archetype.id,
          promptLength: prompt.length,
          promptPreview: prompt.substring(0, 200),
        });

        const result = await generateFluxImage(prompt, {
          width: 1024,
          height: 1024,
          prompt_upsampling: true,
          output_format: 'jpeg',
        });

        if (result.success && result.imageUrl) {
          imageVariants.push({
            archetypeId: archetype.id,
            prompt,
            url: result.imageUrl,
          });

          if (!recipe.heroImageUrl) {
            recipe.heroImageUrl = result.imageUrl;
            recipe.heroArchetypeId = archetype.id;
          }
        } else {
          log.warn('[RecipeGeneration] Image generation failed for archetype', {
            archetypeId: archetype.id,
            error: result.error,
          });
        }
      }

      return imageVariants;
    });

    if (imageGenerationResult.length > 0) {
      recipe.imageVariants = imageGenerationResult;
      recipe.imageUrl = recipe.heroImageUrl ?? imageGenerationResult[0]?.url;

      await recordImageSuccess();
      return {
        success: true,
        imageUrl: recipe.imageUrl,
        imageVariants: imageGenerationResult,
      };
    }

    await recordImageFailure();

    return {
      success: false,
      skipped: false,
      reason: 'flux-api-error',
      error: 'Flux image generation failed',
    };

  } catch (error) {
    log.error('Flux recipe image generation error', { error });
    await recordImageFailure();
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}
