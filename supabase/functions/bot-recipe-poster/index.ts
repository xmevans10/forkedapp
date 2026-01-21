import { serve } from 'https://deno.land/std@0.200.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0'
import { GoogleGenerativeAI } from 'https://esm.sh/@google/generative-ai@0.24.1'

// Deno global type declaration for Edge Functions
declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface GeneratedRecipe {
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
  imageUrl?: string;
  prompt?: string;
  mealType?: string;
  spiceLevel?: string;
  courseType?: string;
  customTags?: string[];
}

interface RecipeGenerationResult {
  recipe: GeneratedRecipe;
  fullPrompt: string;
  rawResponse: string;
  selectedPrompt: string;
  dietaryTags: string[];
}

interface GenerationLogPayload {
  botUserId: string;
  prompt: string;
  recipeTitle?: string | null;
  recipeId?: string | null;
  style?: string | null;
  dietaryTags?: string[] | null;
  fullPrompt?: string | null;
  rawResponse?: string | null;
  errorDetails?: Record<string, unknown> | null;
}

// Bot configurations - cuisine-specific prompts
// These are synced with constants/botConfig.ts but duplicated here for Deno edge function

interface BotConfig {
  prompts: string[];
  dietaryOptions: string[][];
}

// Bot IDs from migration
const BOT_IDS = {
  FORKED: 'facbfa0d-60b0-43c2-8fb2-28d8192f5670',
  MARCO: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  SOFIA: 'b2c3d4e5-f6a7-8901-bcde-f23456789012',
  CARLOS: 'c3d4e5f6-a7b8-9012-cdef-345678901234',
  EMMA: 'd4e5f6a7-b8c9-0123-def0-456789012345',
  JAMES: 'e5f6a7b8-c9d0-1234-ef01-567890123456',
}

// Forked Bot - General recipes
const FORKED_BOT_PROMPTS = [
  "comfort food dinner",
  "healthy weeknight meal",
  "impressive date night dinner",
  "quick and easy lunch",
  "hearty breakfast",
  "vegetarian feast",
  "gluten-free dinner",
  "high-protein meal",
  "low-carb dinner",
  "family favorite recipe",
  "spicy dinner",
  "refreshing summer salad",
  "warming winter soup",
  "decadent dessert",
  "healthy smoothie bowl",
  "gourmet sandwich",
  "creative pasta dish",
  "seasonal vegetable dish",
  "grilled seafood platter",
  "slow-cooked meat dish",
  "vegan power bowl",
  "keto-friendly dinner",
  "paleo meal",
  "classic comfort food with a twist",
  "american diner classic",
  "british pub food",
  "southern comfort food",
  "new england seafood chowder",
  "california cuisine salad"
]

const FORKED_DIETARY_OPTIONS = [
  [], [], [], [], [], ["vegetarian"], ["gluten-free"], ["high-protein"], ["keto"], [],
  [], ["vegetarian"], [], [], ["vegetarian"], [], [], [], [], [],
  ["vegetarian"], [], [], ["vegan"], ["keto"], ["paleo"], [], [], [], [],
  [], [], [], [], [], [], [], [], [], [],
  [], [], [], [], [], [], [], [], [], []
]
// Italian Cuisine - Marco Rossi
const ITALIAN_BOT_PROMPTS = [
  "authentic carbonara",
  "homemade lasagna",
  "risotto alla milanese",
  "ossco buco",
  "tiramisu",
  "focaccia bread",
  "pizza margherita",
  "gnocchi with pesto",
  "chicken parmigiana",
  "eggplant parmigiana",
  "minestrone soup",
  "bruschetta with tomatoes",
  "caprese salad",
  "spaghetti alle vongole",
  "ravioli with sage butter",
  "arancini balls",
  "panzanella salad",
  "cioppino seafood stew",
  "veal saltimbocca",
  "panna cotta"
]

const ITALIAN_DIETARY_OPTIONS = [
  [], [], [], [], [], ["vegetarian"], ["vegetarian"], ["vegetarian"], [], ["vegetarian"],
  ["vegetarian"], ["vegetarian"], ["vegetarian"], [], ["vegetarian"], ["vegetarian"], ["vegetarian"], [], [], []
]
// Asian Fusion - Sofia Chen
const ASIAN_BOT_PROMPTS = [
  "pad thai",
  "sushi rolls",
  "dim sum dumplings",
  "ramen noodle soup",
  "kung pao chicken",
  "bibimbap",
  "vietnamese pho",
  "green curry",
  "tempura vegetables",
  "peking duck",
  "miso soup",
  "spring rolls",
  "teriyaki salmon",
  "kimchi fried rice",
  "beef rendang",
  "nasi goreng",
  "tom yum soup",
  "chicken satay",
  "hainan chicken rice",
  "mapo tofu"
]

const ASIAN_DIETARY_OPTIONS = [
  ["gluten-free"], [], [], [], [], [], [], [], ["vegetarian"], [],
  ["vegetarian"], ["vegetarian"], [], [], [], [], [], [], [], ["vegetarian"]
]
// Latin American - Carlos Mendez
const LATIN_BOT_PROMPTS = [
  "tacos al pastor",
  "chicken enchiladas",
  "beef empanadas",
  "ceviche",
  "arepas",
  "feijoada",
  "lomo saltado",
  "chiles rellenos",
  "tamales",
  "pupusas",
  "ropa vieja",
  "ajiaco soup",
  "mofongo",
  "gallo pinto",
  "chimichurri steak",
  "tres leches cake",
  "guacamole and chips",
  "quesadillas",
  "fajitas",
  "churros"
]

const LATIN_DIETARY_OPTIONS = [
  [], [], [], [], ["gluten-free"], [], [], ["vegetarian"], [], ["gluten-free"],
  [], [], [], ["vegetarian"], [], ["vegetarian"], ["vegetarian"], ["vegetarian"], [], ["vegetarian"]
]
// Mediterranean - Emma Thompson
const MEDITERRANEAN_BOT_PROMPTS = [
  "greek salad",
  "hummus and pita",
  "falafel wrap",
  "shakshuka",
  "moussaka",
  "spanakopita",
  "grilled lamb chops",
  "tzatziki sauce",
  "tabbouleh salad",
  "baba ganoush",
  "chicken souvlaki",
  "stuffed grape leaves",
  "baklava",
  "paella",
  "gazpacho",
  "ratatouille",
  "bouillabaisse",
  "nicoise salad",
  "croque monsieur",
  "crepes"
]

const MEDITERRANEAN_DIETARY_OPTIONS = [
  ["vegetarian"], ["vegetarian"], ["vegetarian"], ["vegetarian"], [], ["vegetarian"], [], ["vegetarian"], ["vegan"], ["vegan"],
  [], ["vegetarian"], ["vegetarian"], [], [], ["vegetarian"], [], [], [], ["vegetarian"]
]

// BBQ & Grilling - James Mitchell
const BBQ_BOT_PROMPTS = [
  "smoked brisket",
  "pulled pork sandwiches",
  "baby back ribs",
  "grilled burgers",
  "beer can chicken",
  "grilled corn on the cob",
  "potato salad",
  "coleslaw",
  "baked beans",
  "cornbread",
  "macaroni and cheese",
  "grilled vegetables",
  "shish kabobs",
  "grilled salmon",
  "buffalo wings",
  "grilled peaches",
  "hot dogs",
  "steak with chimichurri",
  "grilled pizza",
  "cedar plank salmon"
]

const BBQ_DIETARY_OPTIONS = [
  [], [], [], [], [], ["gluten-free"], ["vegetarian"], ["vegetarian"], ["vegetarian"], ["vegetarian"],
  ["vegetarian"], ["vegetarian"], [], [], [], ["vegetarian"], [], ["gluten-free"], ["vegetarian"], ["gluten-free"]
]
// Get bot config by bot ID
function getBotConfig(botId: string): BotConfig | null {
  switch (botId) {
    case BOT_IDS.FORKED:
      return { prompts: FORKED_BOT_PROMPTS, dietaryOptions: FORKED_DIETARY_OPTIONS }
    case BOT_IDS.MARCO:
      return { prompts: ITALIAN_BOT_PROMPTS, dietaryOptions: ITALIAN_DIETARY_OPTIONS }
    case BOT_IDS.SOFIA:
      return { prompts: ASIAN_BOT_PROMPTS, dietaryOptions: ASIAN_DIETARY_OPTIONS }
    case BOT_IDS.CARLOS:
      return { prompts: LATIN_BOT_PROMPTS, dietaryOptions: LATIN_DIETARY_OPTIONS }
    case BOT_IDS.EMMA:
      return { prompts: MEDITERRANEAN_BOT_PROMPTS, dietaryOptions: MEDITERRANEAN_DIETARY_OPTIONS }
    case BOT_IDS.JAMES:
      return { prompts: BBQ_BOT_PROMPTS, dietaryOptions: BBQ_DIETARY_OPTIONS }
    default:
      return null
  }
}

// Get bot-specific image style (using app's available styles)
function getBotImageStyle(botId: string): string {
  switch (botId) {
    case BOT_IDS.FORKED:
      return 'professional' // Professional food photography
    case BOT_IDS.MARCO:
      return 'professional' // Fine dining, professional presentation
    case BOT_IDS.SOFIA:
      return 'cartoon' // Playful, artistic Asian fusion
    case BOT_IDS.CARLOS:
      return 'disposable-camera' // Casual, authentic street food vibe
    case BOT_IDS.EMMA:
      return 'professional' // Classic Mediterranean, professional styling
    case BOT_IDS.JAMES:
      return 'sketchbook' // BBQ & grilling, hand-drawn rustic feel
    default:
      return 'professional' // fallback
  }
}

// Shared recipe generation prompt (synced with constants/recipePrompts.ts)
const RECIPE_GENERATION_PROMPT = `You are a professional chef and recipe developer. Generate a complete recipe based on the user's request.

IMPORTANT: Return ONLY valid JSON in this exact format:
{
  "title": "Herb-Crusted Mediterranean Chicken with Roasted Vegetables",
  "description": "This succulent chicken dish features a crispy herb crust and tender roasted vegetables. The combination of fresh Mediterranean herbs like oregano, thyme, and rosemary creates an aromatic flavor profile, while the roasted bell peppers, zucchini, and cherry tomatoes add natural sweetness and vibrant color. Perfect for a healthy weeknight dinner that feels both elegant and comforting.",
  "ingredients": [
    {"name": "ingredient name", "amount": "1 cup", "unit": "cup"},
    {"name": "another ingredient", "amount": "2", "unit": "tbsp"}
  ],
  "steps": [
    "First cooking step",
    "Second cooking step",
    "Final step"
  ],
  "prepTime": 15,
  "cookTime": 30,
  "servings": 4,
  "style": "style name",
  "dietaryTags": ["tag1", "tag2"],
  "difficulty": "medium",
  "imagePrompt": "Detailed prompt for food photography"
}

User Request: {USER_PROMPT}
Style: {STYLE}
Dietary Restrictions: {DIETARY_TAGS}

Guidelines:
  - Create a delicious, well - balanced recipe
  - Use appropriate cooking techniques based on the recipe type
  - Include exact measurements and clear instructions
  - Make the imagePrompt descriptive for food photography
    - Ensure all ingredients are commonly available
      - Consider prep and cook times realistically
        - Make it accessible for home cooks
          - Assign difficulty level: "easy"(simple ingredients, basic techniques), "medium"(moderate complexity), or "hard"(advanced techniques, many steps)
            - TITLE REQUIREMENTS: Create a specific, descriptive title that includes key ingredients, cooking methods, or distinctive features.Examples: "Herb-Crusted Mediterranean Chicken with Roasted Vegetables"(good) vs "Mediterranean Recipe"(bad).Include what makes the dish unique.IMPORTANT: Do NOT include the image style name(like "Cartoon", "Professional", "Cartoon-Style", etc.) in the title.The style is only for image generation and should not appear in the recipe title.
- DESCRIPTION REQUIREMENTS: Write a concise description(maximum 200 characters) that highlights the dish's unique flavors, cooking techniques, texture, appearance, and what makes it special. Make it enticing and informative. Keep it under 200 characters. CRITICAL: The description must be a complete, grammatically correct sentence or sentences. Do NOT end mid-sentence or leave incomplete phrases. Every sentence must have a subject and predicate. Examples: "A rich and flavorful Louisiana classic" (good) vs "A rich and flavorful Louisiana !" (bad - incomplete).
  - INTELLIGENT SERVING SIZE: Determine appropriate servings based on the recipe type and context:
  * Personal snacks / individual items(ice cream sundae, midnight snack, single dessert, personal snack) → 1 serving(IMPORTANT: Use 1 serving for clearly personal snacks or individual items)
  * Romantic / intimate meals(dinner for two, date night) → 2 servings
  * Small groups(3 people) → 3 servings
    * Family meals(standard dinner, lunch) → 4 servings
      * Medium groups(5 people) → 5 servings
        * Large gatherings(turkey roast, holiday feast, party food) → 6 - 8 servings
          * Appetizers / small plates → 4 - 6 servings
            * Serving sizes can be any reasonable number from 1 - 8(odd numbers like 1, 3, 5, 7 are perfectly valid)
              * Consider the dish type, meal context, and typical portion expectations

Return ONLY the JSON object, no other text.`

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  // Allow public access for bot recipe generation (no auth required)
  // This function is designed to be called by GitHub Actions without authentication

  let generationLogContext: GenerationLogPayload | null = null
  let botUserId: string | null = null
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  )

  try {

    // Get bot_id from request body or query parameter (required)
    // Try to get from query parameter first
    const url = new URL(req.url)
    botUserId = url.searchParams.get('bot_id')

    // If not in query, try request body
    if (!botUserId && req.method === 'POST') {
      try {
        const body = await req.json()
        botUserId = body.bot_id || null
      } catch {
        // Body parsing failed, continue
      }
    }

    if (!botUserId) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'bot_id is required. Please provide bot_id in query parameter or request body.'
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400
        }
      )
    }

    // Get bot config for this bot
    const botConfig = getBotConfig(botUserId)
    if (!botConfig) {
      return new Response(
        JSON.stringify({
          success: false,
          error: `Invalid bot_id: ${botUserId}. Valid bot IDs: ${Object.keys(BOT_IDS).join(', ')}`
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400
        }
      )
    }

    // Check cooldown - prevent generation if last generation was within 30 minutes
    const cooldownCheck = await supabase
      .from('bot_generation_log')
      .select('generated_at')
      .eq('user_id', botUserId)
      .order('generated_at', { ascending: false })
      .limit(1)
      .single()

    if (cooldownCheck.data) {
      const lastGeneration = new Date(cooldownCheck.data.generated_at)
      const now = new Date()
      const timeDiff = now.getTime() - lastGeneration.getTime()
      const minutesDiff = timeDiff / (1000 * 60)

      if (minutesDiff < 30) {
        console.log(`[Cooldown] Bot ${botUserId} skipping generation - last generation was ${Math.round(minutesDiff)} minutes ago`)
        return new Response(
          JSON.stringify({
            success: false,
            error: 'Bot is in cooldown period. Please try again later.',
            cooldown_minutes: Math.ceil(30 - minutesDiff)
          }),
          {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 429
          }
        )
      }
    }

    // Generate a random recipe using bot-specific prompts
    const botImageStyle = getBotImageStyle(botUserId)
    const generationResult = await generateBotRecipe(botConfig, botImageStyle, botUserId)
    const recipe = generationResult.recipe

    recipe.style = recipe.style || botImageStyle
    if (!recipe.dietaryTags || recipe.dietaryTags.length === 0) {
      recipe.dietaryTags = generationResult.dietaryTags
    }

    generationLogContext = {
      botUserId,
      prompt: generationResult.selectedPrompt,
      recipeTitle: recipe.title || null,
      style: recipe.style || botImageStyle,
      dietaryTags: recipe.dietaryTags || [],
      fullPrompt: generationResult.fullPrompt,
      rawResponse: generationResult.rawResponse,
    }

    const promptValidation = validateRecipeAgainstPrompt(generationResult.selectedPrompt, recipe)
    if (!promptValidation.isValid) {
      console.warn('[BotRecipe] Prompt validation failed', promptValidation)
      if (generationLogContext) {
        await logGenerationAttempt(supabase, {
          ...generationLogContext,
          recipeTitle: recipe.title || null,
          errorDetails: {
            reason: 'prompt_validation_failed',
            missingKeywords: promptValidation.keywords,
          },
        })
        generationLogContext = null
      }
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Generated recipe does not match requested dish. Regeneration required.'
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400
        }
      )
    }

    // Generate image using the same logic as our core flow
    // Use professional image style as default for bot-generated recipes
    // Check if recipe is empty (no ingredients/steps) and use empty plate prompt
    const isEmptyRecipe = (recipe.ingredients?.length === 0 && recipe.steps?.length === 0) ||
      (recipe.title?.toLowerCase().includes('nothing') ||
        recipe.title?.toLowerCase().includes('empty') ||
        recipe.title?.toLowerCase().includes('void'));

    // Check if recipe is gruel (title contains "gruel" or description contains "bad prompt detected")
    const isGruelRecipe = recipe.title?.toLowerCase().includes('gruel') ||
      recipe.description?.toLowerCase().includes('bad prompt detected');

    // Gruel fallback image - using a stable, non-expiring placeholder
    // This is shown for inappropriate/blocked content requests
    const GRUEL_IMAGE_URL = 'https://images.unsplash.com/photo-1551881192-36d8c914e356?w=800&q=80';

    let imageUrl: string | null = null;
    if (isEmptyRecipe) {
      imageUrl = await generateEmptyPlateImage();
    } else if (isGruelRecipe) {
      // Use cached gruel image URL instead of generating new image
      console.log('[BotRecipe] Using cached gruel image URL, skipping image generation');
      imageUrl = GRUEL_IMAGE_URL;
    } else {
      const botImageStyle = getBotImageStyle(botUserId);
      imageUrl = await generateRecipeImage(recipe.title, botImageStyle);
    }

    // Apply data adapter - coerce strings, default blanks, map steps to RecipeStep[] format
    // Sanitize ingredients: ensure name, amount, unit are strings with defaults
    const sanitizedIngredients = (recipe.ingredients || []).map((ing: any) => ({
      name: String(ing.name || 'ingredient').trim() || 'ingredient',
      amount: String(ing.amount || '').trim(),
      unit: String(ing.unit || '').trim()
    }));

    // Sanitize steps: map string[] to RecipeStep[] format with string coercion
    const sanitizedSteps = (recipe.steps || [])
      .map((step: any, idx: number) => ({
        step: idx + 1,
        instruction: String(step || '').trim(),
        duration: undefined
      }))
      .filter((step: any) => step.instruction.length > 0); // Remove empty steps

    // Helper function to fix incomplete descriptions
    const fixIncompleteDescription = (desc: string | null | undefined): string | null => {
      if (!desc || typeof desc !== 'string') return null;
      let fixed = desc.trim();
      const cuisinePatterns = [
        'Louisiana', 'Cajun', 'Creole', 'Southern', 'Italian', 'French', 'Mexican',
        'Asian', 'Mediterranean', 'American', 'European', 'Indian', 'Thai', 'Chinese',
        'Japanese', 'Korean', 'Vietnamese', 'Spanish', 'Greek', 'Turkish', 'Moroccan',
        'Lebanese', 'Ethiopian', 'Caribbean', 'Latin', 'Tex-Mex', 'Southwestern'
      ];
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
        const endRegex = new RegExp(`\\b${region}\\s*!\\s*$`, 'gi');
        fixed = fixed.replace(endRegex, () => {
          const fixes: Record<string, string> = {
            'Louisiana': 'Louisiana classic',
            'Cajun': 'Cajun classic',
            'Creole': 'Creole classic',
            'Southern': 'Southern classic',
          };
          return fixes[region] || `${region} dish`;
        });
      }
      fixed = fixed.replace(/\s+!\s+([A-Z][a-z])/g, '. $1');
      return fixed.trim().slice(0, 200) || null;
    };

    // Sanitize text fields with length limits
    const sanitizedTitle = String(recipe.title || 'Untitled Recipe').trim().slice(0, 200);
    const sanitizedDescription = fixIncompleteDescription(recipe.description);
    const sanitizedCaption = recipe.caption ? String(recipe.caption).trim().slice(0, 200) : null;
    const sanitizedPrompt = recipe.prompt ? String(recipe.prompt).trim().slice(0, 500) : null;
    if (generationLogContext) {
      generationLogContext.recipeTitle = sanitizedTitle;
    }

    // Check for duplicate titles before inserting - check GLOBAL recent recipes
    // This prevents different bots from posting the same recipe
    let duplicateSource: string | null = null;
    const duplicateCheck = await supabase
      .from('recipes')
      .select('title')
      .order('created_at', { ascending: false })
      .limit(100)

    if (duplicateCheck.data) {
      const existingTitles = duplicateCheck.data.map((r: { title: string }) => r.title.toLowerCase())
      const newTitle = sanitizedTitle.toLowerCase()

      // Simple similarity check - if title is 80%+ similar to existing titles, skip
      const isDuplicate = existingTitles.some((existingTitle: string) => {
        const similarity = calculateSimilarity(newTitle, existingTitle)
        return similarity > 0.8
      })

      if (isDuplicate) {
        duplicateSource = 'recipes'
      }
    }

    if (!duplicateSource) {
      const logDuplicateCheck = await supabase
        .from('bot_generation_log')
        .select('recipe_title')
        .order('generated_at', { ascending: false })
        .limit(200)

      if (logDuplicateCheck.data) {
        const existingTitles = logDuplicateCheck.data
          .map((entry: { recipe_title: string | null }) => entry.recipe_title?.toLowerCase())
          .filter((title: string | undefined | null): title is string => Boolean(title))
        const newTitle = sanitizedTitle.toLowerCase()

        const isDuplicate = existingTitles.some((existingTitle: string) => {
          const similarity = calculateSimilarity(newTitle, existingTitle)
          return similarity > 0.8
        })

        if (isDuplicate) {
          duplicateSource = 'bot_generation_log'
        }
      }
    }

    if (duplicateSource) {
      console.log(`[Duplicate Detection] Similar title found: ${sanitizedTitle} (source: ${duplicateSource})`)
      if (generationLogContext) {
        await logGenerationAttempt(supabase, {
          ...generationLogContext,
          recipeTitle: sanitizedTitle,
          errorDetails: {
            reason: 'duplicate_title',
            source: duplicateSource
          }
        })
        generationLogContext = null
      }
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Generated recipe title is too similar to existing recipes. Skipping.'
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400
        }
      )
    }

    // Insert recipe using the sanitized data
    const { data, error } = await supabase
      .from('recipes')
      .insert([{
        user_id: botUserId,
        title: sanitizedTitle,
        description: sanitizedDescription,
        caption: sanitizedCaption,
        prompt: sanitizedPrompt,
        image_url: imageUrl || null,
        // Store sanitized ingredients
        ingredients: sanitizedIngredients,
        // Store sanitized steps in RecipeStep[] format
        steps: sanitizedSteps,
        style: recipe.style || null,
        dietary_tags: recipe.dietaryTags || [],
        prep_time: recipe.prepTime || null,
        cook_time: recipe.cookTime || null,
        servings: recipe.servings || null,
        is_public: true,
      }])
      .select()
      .single()

    if (error) {
      console.error('Error inserting recipe:', error)
      throw error
    }

    console.log('Bot recipe created successfully:', data.id)

    if (generationLogContext) {
      await logGenerationAttempt(supabase, {
        ...generationLogContext,
        recipeTitle: sanitizedTitle,
        recipeId: data.id,
        errorDetails: null
      })
      generationLogContext = null
    }

    return new Response(
      JSON.stringify({
        success: true,
        recipe_id: data.id,
        title: data.title
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200
      }
    )

  } catch (error) {
    console.error('Bot recipe generation failed:', error)

    // Always log errors, even if generationLogContext is not set
    const errorPayload: GenerationLogPayload = generationLogContext || {
      botUserId: botUserId || 'unknown',
      prompt: 'unknown',
      recipeTitle: null,
      recipeId: null,
      style: null,
      dietaryTags: null,
      fullPrompt: null,
      rawResponse: null,
    }

    await logGenerationAttempt(supabase, {
      ...errorPayload,
      errorDetails: {
        reason: 'unhandled_error',
        message: error instanceof Error ? error.message : 'Unknown error'
      }
    })

    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500
      }
    )
  }
})

/**
 * Calculate similarity between two strings using simple word overlap
 * Returns a value between 0 and 1, where 1 is identical
 */
const PROMPT_STOP_WORDS = new Set([
  'and', 'with', 'the', 'this', 'that', 'dish', 'recipe', 'meal', 'dinner', 'lunch', 'breakfast',
  'snack', 'make', 'create', 'serve', 'for', 'easy', 'quick', 'healthy', 'delicious', 'flavorful',
  'hearty', 'comfort', 'food', 'fresh', 'simple', 'perfect', 'classic'
])

function extractSignificantKeywords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map(word => word.trim())
    .filter(word => word.length >= 4 && !PROMPT_STOP_WORDS.has(word))
}

function buildValidationCorpus(recipe: GeneratedRecipe): string {
  const parts = [
    recipe.title || '',
    recipe.description || '',
    ...(recipe.ingredients || []).map(ing => ing.name || ''),
    ...(recipe.steps || []),
  ]
  return parts.join(' ').toLowerCase()
}

function validateRecipeAgainstPrompt(prompt: string, recipe: GeneratedRecipe): { isValid: boolean; keywords: string[] } {
  const keywords = extractSignificantKeywords(prompt)
  if (keywords.length === 0) {
    return { isValid: true, keywords }
  }
  const corpus = buildValidationCorpus(recipe)
  const hasMatch = keywords.some(keyword => corpus.includes(keyword))
  return { isValid: hasMatch, keywords }
}

async function logGenerationAttempt(
  supabaseClient: ReturnType<typeof createClient>,
  payload: GenerationLogPayload
): Promise<void> {
  const { data, error } = await supabaseClient
    .from('bot_generation_log')
    .insert([{
      recipe_title: payload.recipeTitle ?? null,
      prompt: payload.prompt || 'unknown',
      style: payload.style || null,
      dietary_tags: payload.dietaryTags ?? null,
      recipe_id: payload.recipeId ?? null,
      user_id: payload.botUserId,
      full_prompt: payload.fullPrompt ?? null,
      raw_response: payload.rawResponse ?? null,
      error_details: payload.errorDetails ?? null
    }])

  if (error) {
    console.error('❌ Failed to log generation attempt:', {
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
      payload: {
        user_id: payload.botUserId,
        recipe_title: payload.recipeTitle,
        has_full_prompt: !!payload.fullPrompt,
        has_raw_response: !!payload.rawResponse,
        has_error_details: !!payload.errorDetails
      }
    })
    throw error
  }

  console.log('📊 Generation attempt logged to bot_generation_log', {
    id: data?.[0]?.id,
    user_id: payload.botUserId,
    recipe_title: payload.recipeTitle,
    has_full_prompt: !!payload.fullPrompt,
    has_raw_response: !!payload.rawResponse,
    has_error_details: !!payload.errorDetails
  })
}

function calculateSimilarity(str1: string, str2: string): number {
  const words1 = str1.toLowerCase().split(/\s+/)
  const words2 = str2.toLowerCase().split(/\s+/)

  const set1 = new Set(words1)
  const set2 = new Set(words2)

  const intersection = new Set([...set1].filter(x => set2.has(x)))
  const union = new Set([...set1, ...set2])

  return intersection.size / union.size
}

async function generateBotRecipe(botConfig: BotConfig, style: string, botUserId: string): Promise<RecipeGenerationResult> {
  const randomIndex = Math.floor(Math.random() * botConfig.prompts.length)
  const prompt = botConfig.prompts[randomIndex]
  const dietaryTags = botConfig.dietaryOptions[randomIndex]

  const geminiApiKey = Deno.env.get('GEMINI_API_KEY')
  if (!geminiApiKey) {
    throw new Error('GEMINI_API_KEY not configured')
  }

  const genAI = new GoogleGenerativeAI(geminiApiKey)
  const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' })

  const dietaryTagsText = dietaryTags.length > 0 ? dietaryTags.join(', ') : 'none'

  const generationPrompt = RECIPE_GENERATION_PROMPT
    .replace('{USER_PROMPT}', prompt)
    .replace('{STYLE}', style)
    .replace('{DIETARY_TAGS}', dietaryTagsText)

  console.log('[Gemini] Prepared prompt for bot', {
    bot: botUserId,
    selectedPrompt: prompt,
    style,
    dietaryTags: dietaryTagsText
  })
  console.log('[Gemini] Full prompt:\n', generationPrompt)

  const result = await model.generateContent(generationPrompt)
  const response = await result.response
  const generatedText = response.text()

  console.log('[Gemini] Raw response:\n', generatedText)

  if (!generatedText) {
    throw new Error('No content generated by Gemini')
  }

  let recipe: GeneratedRecipe
  try {
    const jsonMatch = generatedText.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      recipe = JSON.parse(jsonMatch[0])
    } else {
      throw new Error('No JSON found in response')
    }
  } catch (parseError) {
    console.error('Failed to parse Gemini response:', generatedText)
    throw new Error('Invalid JSON response from Gemini')
  }

  recipe.prompt = prompt
  recipe.imagePrompt = recipe.imagePrompt || `Professional food photography of ${recipe.title}`

  if ((!recipe.ingredients || recipe.ingredients.length === 0) &&
    (!recipe.steps || recipe.steps.length === 0)) {
    console.warn('[BotRecipe] Generated empty recipe, skipping and regenerating')
  }

  return {
    recipe,
    fullPrompt: generationPrompt,
    rawResponse: generatedText,
    selectedPrompt: prompt,
    dietaryTags,
  }
}


async function generateEmptyPlateImage(): Promise<string | null> {
  try {
    const bflApiKey = Deno.env.get('BFL_API_KEY')
    if (!bflApiKey) {
      console.warn('BFL_API_KEY not configured, skipping image generation')
      return null
    }

    const emptyPlatePrompt = 'an empty plate on a white table, minimalistic, clean, professional food photography, soft lighting'

    // Create the image generation request with x-key header
    const response = await fetch('https://api.bfl.ai/v1/flux-pro-1.1', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'x-key': bflApiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt: emptyPlatePrompt,
        width: 1024,
        height: 1024,
        output_format: 'jpeg',
        prompt_upsampling: true,
        safety_tolerance: 2,
      })
    })

    if (!response.ok) {
      console.error('BFL API error:', response.status, await response.text())
      return null
    }

    const data = await response.json()
    const { id, polling_url } = data

    // Poll for the result
    return await pollForFluxResult(polling_url, id, bflApiKey)

  } catch (error) {
    console.error('Empty plate image generation failed:', error)
    return null
  }
}

// Note: generateGruelImage is currently unused as we use a cached gruel image URL
// Keeping this function for potential future use and exporting for reuse elsewhere
export async function generateGruelImage(): Promise<string | null> {
  try {
    const bflApiKey = Deno.env.get('BFL_API_KEY')
    if (!bflApiKey) {
      console.warn('BFL_API_KEY not configured, skipping image generation')
      return null
    }

    const gruelPrompt = 'a plain bowl of gruel on a simple wooden table, minimalistic, unappetizing, professional food photography'

    // Create the image generation request with x-key header
    const response = await fetch('https://api.bfl.ai/v1/flux-pro-1.1', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'x-key': bflApiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt: gruelPrompt,
        width: 1024,
        height: 1024,
        output_format: 'jpeg',
        prompt_upsampling: true,
        safety_tolerance: 2,
      })
    })

    if (!response.ok) {
      console.error('BFL API error:', response.status, await response.text())
      return null
    }

    const data = await response.json()
    const { id, polling_url } = data

    // Poll for the result
    return await pollForFluxResult(polling_url, id, bflApiKey)

  } catch (error) {
    console.error('Gruel image generation failed:', error)
    return null
  }
}

async function generateRecipeImage(recipeTitle: string, style: string): Promise<string | null> {
  try {
    const bflApiKey = Deno.env.get('BFL_API_KEY')
    if (!bflApiKey) {
      console.warn('BFL_API_KEY not configured, skipping image generation')
      return null
    }

    // Generate style-specific image prompt using enhanced template system
    const imagePrompt = generateStyleBasedImagePrompt(recipeTitle, style)

    // Create the image generation request with x-key header
    const response = await fetch('https://api.bfl.ai/v1/flux-pro-1.1', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'x-key': bflApiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt: imagePrompt,
        width: 1024,
        height: 1024,
        output_format: 'jpeg',
        prompt_upsampling: true,
        safety_tolerance: 2,
      })
    })

    if (!response.ok) {
      console.error('BFL API error:', response.status, await response.text())
      return null
    }

    const data = await response.json()
    const { id, polling_url } = data

    // Poll for the result
    return await pollForFluxResult(polling_url, id, bflApiKey)

  } catch (error) {
    console.error('Image generation failed:', error)
    return null
  }
}

/**
 * Generate style-specific image prompt with enhanced composition rules
 * NOTE: Full version with 19 styles is in services/flux/prompts.ts (generateStyleBasedImagePrompt)
 * This version is kept in sync with the main prompts file. Keep both updated when adding new styles.
 * See /code-bloat-refactoring.plan.md Phase 6 for details on shared prompt consolidation.
 */
function generateStyleBasedImagePrompt(recipeTitle: string, style: string): string {
  // Map styles to aesthetic choices with composition rules
  const styleMap: Record<string, { view: string; background: string; aesthetic: string; composition: string }> = {
    comfort: {
      view: '45-degree',
      background: 'Rustic wooden table with warm tones and natural grain',
      aesthetic: 'Cozy, inviting, and homestyle. Evokes warmth and nostalgia.',
      composition: 'Centered, warm, inviting composition with rustic charm',
    },
    fine: {
      view: '45-degree',
      background: 'Elegant marble surface with subtle veining',
      aesthetic: 'Refined, sophisticated, and upscale. Restaurant-quality presentation.',
      composition: 'Perfectly centered, elegant, sophisticated composition',
    },
    street: {
      view: 'top-down',
      background: 'Weathered street vendor cart or newspaper',
      aesthetic: 'Casual, authentic, and vibrant. Street food energy.',
      composition: 'Centered top-down view, casual but balanced composition',
    },
    fusion: {
      view: '45-degree',
      background: 'Modern slate or concrete surface',
      aesthetic: 'Contemporary, artistic, and innovative. Bold flavor combinations.',
      composition: 'Centered, modern, artistic composition with bold visual impact',
    },
    traditional: {
      view: '45-degree',
      background: 'Traditional serving surface appropriate to cuisine',
      aesthetic: 'Authentic, classic, and culturally respectful presentation.',
      composition: 'Centered, traditional, culturally appropriate composition',
    },
    mediterranean: {
      view: '45-degree',
      background: 'Natural stone or terracotta surface with Mediterranean colors',
      aesthetic: 'Fresh, healthy, and sun-kissed. Mediterranean lifestyle.',
      composition: 'Centered, fresh, sun-kissed composition with natural balance',
    },
    asian: {
      view: '45-degree',
      background: 'Bamboo or dark wood surface with Asian aesthetic',
      aesthetic: 'Harmonious, balanced, and umami-rich. Asian culinary tradition.',
      composition: 'Centered, harmonious, balanced composition with Asian aesthetic',
    },
    latin: {
      view: '45-degree',
      background: 'Colorful ceramic or vibrant surface with Latin flair',
      aesthetic: 'Vibrant, colorful, and spicy. Latin American energy.',
      composition: 'Centered, vibrant, colorful composition with Latin energy',
    },
    italian: {
      view: '45-degree',
      background: 'Italian marble or rustic wood with Italian colors',
      aesthetic: 'Rustic, authentic, and herbaceous. Italian culinary tradition.',
      composition: 'Centered, rustic, authentic Italian composition',
    },
    french: {
      view: '45-degree',
      background: 'Elegant French surface with sophisticated tones',
      aesthetic: 'Elegant, refined, and sophisticated. French culinary artistry.',
      composition: 'Centered, elegant, refined French composition',
    },
    bbq: {
      view: '45-degree',
      background: 'Weathered wood or metal surface with BBQ aesthetic',
      aesthetic: 'Smoky, charred, and outdoor cooking energy.',
      composition: 'Centered, smoky, outdoor cooking composition',
    },
    baked: {
      view: '45-degree',
      background: 'Warm kitchen surface with baking aesthetic',
      aesthetic: 'Warm, comforting, and home-baked goodness.',
      composition: 'Centered, warm, home-baked composition',
    },
    raw: {
      view: '45-degree',
      background: 'Natural, organic surface with fresh aesthetic',
      aesthetic: 'Fresh, natural, and uncooked vitality.',
      composition: 'Centered, fresh, natural raw food composition',
    },
    soup: {
      view: '45-degree',
      background: 'Warm, comforting surface with soup aesthetic',
      aesthetic: 'Warm, comforting, and nourishing.',
      composition: 'Centered, warm, comforting soup composition',
    },
    pasta: {
      view: '45-degree',
      background: 'Italian-inspired surface with pasta aesthetic',
      aesthetic: 'Creamy, satisfying, and Italian comfort.',
      composition: 'Centered, creamy, Italian pasta composition',
    },
    'one-pot': {
      view: '45-degree',
      background: 'Simple, practical surface with one-pot aesthetic',
      aesthetic: 'Simple, practical, and convenient cooking.',
      composition: 'Centered, simple, practical one-pot composition',
    },
    professional: {
      view: '45-degree',
      background: 'Professional studio setting with clean white or neutral surface',
      aesthetic: 'Professional food photography with perfect lighting and composition.',
      composition: 'Perfectly centered, professional, appetizing composition',
    },
    cartoon: {
      view: '45-degree',
      background: 'Natural kitchen setting with wooden surfaces, subway tiles, or stone countertops',
      aesthetic: 'Realistic illustrated food art with natural textures and authentic details. Professional yet approachable presentation.',
      composition: 'Centered, realistic illustrated composition with natural proportions',
    },
    'disposable-camera': {
      view: '45-degree',
      background: 'Vintage 1990s setting with worn surface and date stamp visible',
      aesthetic: 'Grainy, nostalgic 35mm disposable camera aesthetic with light leaks. Washed-out colors and timestamp in corner.',
      composition: 'Casual off-center composition with vintage date stamp visible',
    },
    sketchbook: {
      view: '45-degree',
      background: 'Textured paper or sketchbook page with pencil marks',
      aesthetic: 'Hand-drawn pencil sketch with detailed shading and crosshatching. Artistic, detailed line work on paper.',
      composition: 'Detailed sketch composition with visible pencil strokes and shading',
    },
    polaroid: {
      view: '45-degree',
      background: 'Instant film photography with white Polaroid border',
      aesthetic: 'Instant camera aesthetic with characteristic white borders and slightly faded colors. Nostalgic 1980s feel.',
      composition: 'Casual centered composition with thick white Polaroid borders',
    },
    watercolor: {
      view: '45-degree',
      background: 'Soft watercolor painted surface with blended colors',
      aesthetic: 'Soft painted food illustration with watercolor technique. Dreamy, artistic, with flowing color gradients.',
      composition: 'Painterly watercolor composition with soft color transitions',
    },
    vintage: {
      view: '45-degree',
      background: 'Retro 1970s kitchen setting with warm muted tones',
      aesthetic: 'Retro 1970s food magazine photography with warm color palette. Nostalgic, earthy, and sophisticated styling.',
      composition: 'Centered 1970s-style composition with warm, muted color grading',
    },
    minimalist: {
      view: '45-degree',
      background: 'Pure white or very light neutral surface with minimal styling',
      aesthetic: 'Clean, simple, minimalist aesthetic with high-key lighting. Focuses entirely on the dish with no distractions.',
      composition: 'Clean, centered, minimalist composition with maximum whitespace',
    },
  }

  const styleConfig = styleMap[style] || styleMap.professional

  // Generate style-specific prompts with unique structures for each artistic approach
  if (style === 'cartoon') {
    return `Realistic food illustration: ${recipeTitle}

STYLE: Realistic illustrated food art with natural textures and authentic details
TECHNIQUE: Detailed illustration with realistic proportions, natural colors, and lifelike representation

COMPOSITION:
|- Natural kitchen background with wooden surfaces, subway tiles, or stone countertops
|- Dish depicted with realistic proportions and authentic appearance
|- Natural color palette with realistic food colors and textures
|- Realistic food styling with proper ingredient placement
|- Authentic kitchen setting with subtle background elements
|- Professional yet approachable presentation

LIGHTING:
|- Natural window lighting with soft, realistic shadows
|- Gentle highlights and dimensional shading
|- Realistic depth and texture rendering
|- Natural color temperature and lighting quality
|- Soft shadows that enhance realism

VISUAL ELEMENTS:
|- The dish as the main subject with realistic detail
|- Supporting ingredients arranged naturally around the dish
|- Natural kitchen props and serving surfaces
|- Wooden cutting boards, ceramic plates, or appropriate serving vessels
|- Subtle background elements suggesting a real kitchen environment
|- Realistic textures: wood grain, fabric, ceramic, food surfaces

OUTPUT: Realistic food illustration with natural kitchen setting, authentic and appetizing`;
  }

  if (style === 'disposable-camera') {
    return `Disposable camera snapshot: ${recipeTitle}

MEDIUM: Vintage 1990s point-and-shoot film photography, 35mm disposable camera
AESTHETIC: Nostalgic, grainy, imperfect, authentic disposable camera quality

FILM CHARACTERISTICS:
|- Heavy grain and noise throughout image
|- Washed out, faded color palette with color shifts
|- Light leaks in corners (yellow, green, or pink tints)
|- Vignetting around edges with darkened corners
|- Soft focus and slightly blurry areas
|- Uneven exposure and color casting
|- Visible date stamp in corner (format: MM/DD/YY)

COMPOSITION:
|- Off-center, casual snapshot framing (not perfectly composed)
|- Imperfect white balance (warm or cool color cast)
|- Slightly crooked or tilted horizon
|- Random subject placement, not centered
|- Accidental reflection or finger near edge possible

LIGHTING:
|- Inconsistent, natural indoor or outdoor lighting
|- Flat, unflattering light quality
|- No professional fill lighting or softboxes
|- Shadow and highlight clipping
|- Color temperature shifts

PROPS & SETTING:
|- Casual home kitchen or outdoor picnic setting
|- Authentic vintage 1990s background elements
|- Worn, lived-in surface textures
|- Real household items scattered around
|- No styled or artificial elements

OUTPUT: Authentic 1990s disposable camera photo, imperfect and wonderfully nostalgic`;
  }

  if (style === 'sketchbook') {
    return `Detailed pencil sketch: ${recipeTitle}

MEDIUM: Graphite pencil drawing on textured paper, sketchbook page
TECHNIQUE: Hand-drawn, detailed line work with careful shading and crosshatching

DRAWING STYLE:
|- Realistic detailed pencil rendering of the dish
|- Visible pencil strokes and hatching lines
|- Detailed crosshatching for shadows and depth
|- Varied line weights (thicker outlines, lighter detail lines)
|- Careful attention to texture (fabric weave, surface texture, ingredient detail)

COMPOSITION:
|- Centered dish occupying 60-70% of the page
|- Sketched background with light detail work
|- Annotations or recipe notes visible around edges
|- Page edges and paper texture visible
|- Slight wear marks, smudges, or eraser marks authentic to sketchbook

SHADING:
|- Gradual tonal transitions using pencil shading
|- Significant shadow areas rendered with crosshatching
|- Careful highlight preservation (white paper showing through)
|- Dimensional, sculptural quality to the rendering
|- Deep shadow areas with layered hatching

DETAILS:
|- Meticulous ingredient detail and textures
|- Careful rendering of food surfaces and contours
|- Realistic material representation (glossy, matte, translucent)
|- Subtle background elements suggesting kitchen setting
|- Sketch lines and construction marks visible

OUTPUT: Beautiful detailed pencil sketch, perfect for fine art food illustration`;
  }

  if (style === 'polaroid') {
    return `Polaroid instant photograph: ${recipeTitle}

MEDIUM: Instant film photography, Fujifilm Instax or Polaroid format
AESTHETIC: Nostalgic 1980s instant camera aesthetic, authentic Polaroid look

FILM CHARACTERISTICS:
|- Characteristic thick white Polaroid borders on all sides
|- Slightly faded and desaturated color palette
|- Warm color cast with slight color shifts
|- Slight soft focus and gentle vignetting
|- Grainy texture typical of instant film
|- Subtle light leaks or color variations

COMPOSITION:
|- Casual, centered composition
|- Subject filling most of frame but with significant white border
|- Natural, relaxed styling suggesting spontaneous capture
|- Slight imperfections or color shifts authentic to instant film
|- Composition slightly off-center within the white border

LIGHTING:
|- Natural, slightly warm lighting
|- Soft, diffused light quality
|- No harsh shadows or dramatic contrast
|- Warm color temperature throughout
|- Gentle, nostalgic light quality

SETTING:
|- Casual home kitchen or dining setting
|- Simple, authentic background
|- Vintage 1980s aesthetic and styling
|- Real household items or simple props
|- No over-styled or artificial elements

OUTPUT: Authentic 1980s instant Polaroid photograph, nostalgic and charming`;
  }

  if (style === 'watercolor') {
    return `Watercolor food illustration: ${recipeTitle}

MEDIUM: Watercolor on paper, artistic food illustration
TECHNIQUE: Soft painted technique with flowing colors and blended transitions

PAINTING STYLE:
|- Soft, flowing watercolor washes
|- Blended colors transitioning smoothly into each other
|- Visible brushstrokes and paint texture
|- Watercolor blooms and organic color mixing
|- Transparency and layering effects

COLOR PALETTE:
|- Soft, artistic color choices (not photorealistic)
|- Color harmonies and intentional palette choices
|- Gentle color gradations and transitions
|- Slightly desaturated or artistic color interpretation
|- Natural, organic color mixing visible

COMPOSITION:
|- Centered dish with artistic negative space
|- Suggested background rather than detailed rendering
|- Focus on the main subject with loose background
|- Artistic framing and composition choices
|- Paper texture visible in some areas

DETAILS:
|- Simplified representation of ingredients
|- Focus on color and form rather than photorealism
|- Fluid, artistic detail work
|- Suggested texture rather than exact rendering
|- Artistic interpretation of the dish

AESTHETIC:
|- Dreamy, artistic, and whimsical
|- Sophisticated yet approachable
|- Perfect for food blogs, cookbooks, and art prints
|- Combines realism with artistic interpretation

OUTPUT: Beautiful watercolor food illustration, dreamy and artistic`;
  }

  if (style === 'vintage') {
    return `1970s retro food photography: ${recipeTitle}

MEDIUM: 1970s color film photography, magazine-style food photography
AESTHETIC: Nostalgic 1970s food magazine aesthetic, warm color palette

FILM & PROCESSING:
|- Warm color grading with yellows and oranges
|- Slightly muted, desaturated color palette
|- Slight color shifts and grain typical of 1970s film
|- Warm light temperature throughout
|- Subtle vignetting around edges

COMPOSITION:
|- Centered, classic food photography composition
|- Generous negative space and styling elements
|- Serving dish or plate as focal point
|- Complementary props and background elements
|- Professional but relaxed styling

STYLING:
|- Authentic 1970s serving dishes and props
|- Earth tones, orange, avocado, and harvest colors
|- Wood surfaces or vintage linens
|- Period-appropriate food styling
|- Artistic plating and arrangement

LIGHTING:
|- Warm, diffused natural light
|- Soft shadows and gentle contrast
|- Golden hour or warm indoor lighting quality
|- Professional but not overly dramatic
|- Emphasizes warm tones and texture

BACKGROUND:
|- 1970s kitchen or dining setting
|- Warm-toned surfaces and textures
|- Vintage props and decorative elements
|- Suggests warm, approachable comfort food era
|- Sophisticated yet homey aesthetic

OUTPUT: Authentic 1970s food magazine photograph, warm and nostalgic`;
  }

  if (style === 'minimalist') {
    return `Minimalist food photography: ${recipeTitle}

AESTHETIC: Clean, simple, minimalist approach with maximum impact from simplicity
PHILOSOPHY: "Less is more" - focus entirely on the dish with zero distractions

COMPOSITION:
|- Perfectly centered dish on clean background
|- Enormous negative space (70%+ of frame)
|- No props, garnishes, or supporting elements
|- Maximum whitespace surrounding the subject
|- Completely clean, uncluttered frame

BACKGROUND:
|- Pure white or very light neutral surface
|- Perfectly uniform, no texture or variation
|- No shadows or gradations on background
|- Absolute cleanliness and sterility
|- High-key, bright background

LIGHTING:
|- Bright, even, diffused studio lighting
|- Zero shadows on background
|- Soft light emphasizing form without drama
|- Clean, professional, clinical lighting
|- Focus on the dish itself, not light effects

STYLING:
|- The dish alone, no plating garnish
|- No supporting elements whatsoever
|- Clean, simple plate or serving vessel
|- Absolute absence of decoration
|- Pure focus on the food item

DISH PRESENTATION:
|- Impeccably plated but simple
|- Clean lines and geometric form
|- Textural interest from the food itself
|- Emphasizes ingredients and colors
|- Allows the food to be the sole focus

OUTPUT: Ultra-clean minimalist food photograph, pure and sophisticated`;
  }

  // Default prompt for other styles
  return `Professional food photography: ${recipeTitle}

LAYOUT:
|- View: ${styleConfig.view}
|- Background: ${styleConfig.background}
|- Lighting: Natural window lighting with soft diffusion, creating gentle highlights and shadows
|- Style: Photorealistic, appetizing, professional food photography aesthetic
|- Shadows: Soft and dimensional, enhancing depth and texture
|- Focus: Sharp focus on the dish with slight background blur
|- Depth: Shallow depth of field emphasizing the main dish
|- Balance: Equal negative space on all sides of the dish for perfect composition

COMPOSITION:
|- Primary Subject: Dish centered in frame, occupying 60-70% of image area
|- Balance: Equal negative space on all sides of the dish
|- Rule of Thirds: Main focal point at center intersection
|- Symmetry: Balanced composition with dish as clear focal point
|- Orientation: Dish positioned at center of frame, not off to sides
|- Centering: Subject perfectly centered both horizontally and vertically

DISH:
|- Presentation: Artfully plated with attention to color, texture, and composition
|- Plate: Appropriate dishware for the style
|- Contents: ${recipeTitle} with visible key ingredients
|- Arrangement: Thoughtfully composed to showcase the dish's best qualities
|- Garnish: Fresh herbs or complementary garnish that enhances visual appeal
|- Temperature: Steam or freshness indicators if appropriate

High-resolution, photorealistic, professional food photography quality, appetizing presentation, Instagram-worthy aesthetic.`
}

async function pollForFluxResult(
  pollingUrl: string,
  requestId: string,
  bflApiKey: string
): Promise<string | null> {
  const maxAttempts = 60 // 30 seconds max (0.5s intervals)
  let attempts = 0

  while (attempts < maxAttempts) {
    try {
      // Wait 0.5 seconds
      await new Promise(resolve => setTimeout(resolve, 500))
      attempts++

      const response = await fetch(pollingUrl, {
        headers: {
          'accept': 'application/json',
          'x-key': bflApiKey,
        },
      })

      if (!response.ok) {
        console.error(`[Flux] Polling error: ${response.status}`)
        continue
      }

      const data = await response.json()
      const { status, result, error } = data

      if (status === 'Ready' && result?.sample) {
        console.log('✅ Flux image generated successfully')
        // Download and store the image permanently in Supabase Storage
        return await downloadAndStoreImage(result.sample, requestId)
      } else if (status === 'Error' || status === 'Failed') {
        console.error(`[Flux] Generation failed: ${error || 'Unknown error'}`)
        return null
      } else if (status === 'Processing') {
        // Continue polling
        continue
      }

    } catch (error) {
      console.error(`[Flux] Error polling for result (attempt ${attempts}):`, error)
      // Continue polling unless it's a critical error
    }
  }

  // Timeout
  console.error(`[Flux] Timeout waiting for image generation (${maxAttempts} attempts)`)
  return null
}

async function downloadAndStoreImage(signedUrl: string, requestId: string): Promise<string | null> {
  try {
    // Create Supabase client for storage operations
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Download the image from the signed URL
    const imageResponse = await fetch(signedUrl)
    if (!imageResponse.ok) {
      console.error('[Storage] Failed to download image:', imageResponse.status)
      return null
    }

    const imageBuffer = await imageResponse.arrayBuffer()
    const imageBytes = new Uint8Array(imageBuffer)

    // Generate a unique filename
    const filename = `bot-recipes/${requestId}.jpg`

    // Upload to Supabase Storage
    const { error } = await supabase.storage
      .from('recipe-images')
      .upload(filename, imageBytes, {
        contentType: 'image/jpeg',
        upsert: true
      })

    if (error) {
      console.error('[Storage] Failed to upload image:', error)
      return null
    }

    // Get the public URL
    const { data: urlData } = supabase.storage
      .from('recipe-images')
      .getPublicUrl(filename)

    console.log('[Storage] Image stored permanently:', urlData.publicUrl)
    return urlData.publicUrl

  } catch (error) {
    console.error('[Storage] Error downloading and storing image:', error)
    return null
  }
}
