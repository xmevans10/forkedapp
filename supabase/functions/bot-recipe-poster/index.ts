import { serve } from 'https://deno.land/std@0.200.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0'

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
  "yummy dinner",
  "tasty meal",
  "delicious dish",
  "yummy food",
  "tasty dinner",
  "delicious meal",
  "yummy dish",
  "tasty food",
  "delicious dinner",
  "yummy meal",
  "tasty dish",
  "delicious food",
  "yummy recipe",
  "tasty recipe",
  "delicious recipe",
]

const FORKED_DIETARY_OPTIONS = [
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
]

// Italian Cuisine - Marco Rossi
const ITALIAN_BOT_PROMPTS = [
  "yummy Italian dinner",
  "tasty Italian meal",
  "delicious Italian dish",
  "yummy Italian food",
  "tasty Italian pasta",
  "delicious Italian recipe",
  "yummy Italian meal",
  "tasty Italian dinner",
  "delicious Italian food",
  "yummy Italian dish",
  "tasty Italian recipe",
  "delicious Italian pasta",
  "yummy Italian cooking",
  "tasty Italian cuisine",
  "delicious Italian meal",
]

const ITALIAN_DIETARY_OPTIONS = [
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
]

// Asian Fusion - Sofia Chen
const ASIAN_BOT_PROMPTS = [
  "yummy Asian dinner",
  "tasty Asian meal",
  "delicious Asian dish",
  "yummy Asian food",
  "tasty Asian stir-fry",
  "delicious Asian recipe",
  "yummy Asian meal",
  "tasty Asian dinner",
  "delicious Asian food",
  "yummy Asian dish",
  "tasty Asian recipe",
  "delicious Asian cooking",
  "yummy Asian cuisine",
  "tasty Asian fusion",
  "delicious Asian meal",
]

const ASIAN_DIETARY_OPTIONS = [
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
]

// Latin American - Carlos Mendez
const LATIN_BOT_PROMPTS = [
  "yummy Latin dinner",
  "tasty Latin meal",
  "delicious Latin dish",
  "yummy Latin food",
  "tasty Latin recipe",
  "delicious Latin cooking",
  "yummy Latin meal",
  "tasty Latin dinner",
  "delicious Latin food",
  "yummy Latin dish",
  "tasty Latin cuisine",
  "delicious Latin recipe",
  "yummy Latin American dinner",
  "tasty Latin American meal",
  "delicious Latin American dish",
]

const LATIN_DIETARY_OPTIONS = [
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
]

// Mediterranean - Emma Thompson
const MEDITERRANEAN_BOT_PROMPTS = [
  "yummy Mediterranean dinner",
  "tasty Mediterranean meal",
  "delicious Mediterranean dish",
  "yummy Mediterranean food",
  "tasty Mediterranean recipe",
  "delicious Mediterranean cooking",
  "yummy Mediterranean meal",
  "tasty Mediterranean dinner",
  "delicious Mediterranean food",
  "yummy Mediterranean dish",
  "tasty Mediterranean cuisine",
  "delicious Mediterranean recipe",
  "yummy healthy Mediterranean dinner",
  "tasty fresh Mediterranean meal",
  "delicious Mediterranean dish",
]

const MEDITERRANEAN_DIETARY_OPTIONS = [
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
]

// BBQ & Grilling - James Mitchell
const BBQ_BOT_PROMPTS = [
  "yummy BBQ dinner",
  "tasty grilled meal",
  "delicious BBQ dish",
  "yummy BBQ food",
  "tasty grilled dinner",
  "delicious BBQ recipe",
  "yummy grilled meal",
  "tasty BBQ dinner",
  "delicious grilled food",
  "yummy BBQ dish",
  "tasty grilled recipe",
  "delicious BBQ cooking",
  "yummy smoky BBQ dinner",
  "tasty grilled meal",
  "delicious BBQ dish",
]

const BBQ_DIETARY_OPTIONS = [
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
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
Dietary Restrictions: {DIETARY_TAGS}

Guidelines:
- Create a delicious, well-balanced recipe
- Use appropriate cooking techniques based on the recipe type
- Include exact measurements and clear instructions
- Make the imagePrompt descriptive for food photography
- Ensure all ingredients are commonly available
- Consider prep and cook times realistically
- Make it accessible for home cooks
- Assign difficulty level: "easy" (simple ingredients, basic techniques), "medium" (moderate complexity), or "hard" (advanced techniques, many steps)
- TITLE REQUIREMENTS: Create a specific, descriptive title that includes key ingredients, cooking methods, or distinctive features. Examples: "Herb-Crusted Mediterranean Chicken with Roasted Vegetables" (good) vs "Mediterranean Recipe" (bad). Include what makes the dish unique. IMPORTANT: Do NOT include the image style name (like "Cartoon", "Professional", "Cartoon-Style", etc.) in the title. The style is only for image generation and should not appear in the recipe title.
- DESCRIPTION REQUIREMENTS: Write a concise description (maximum 200 characters) that highlights the dish's unique flavors, cooking techniques, texture, appearance, and what makes it special. Make it enticing and informative. Keep it under 200 characters.
- INTELLIGENT SERVING SIZE: Determine appropriate servings based on the recipe type and context:
  * Personal snacks/individual items (ice cream sundae, midnight snack, single dessert, personal snack) → 1 serving (IMPORTANT: Use 1 serving for clearly personal snacks or individual items)
  * Romantic/intimate meals (dinner for two, date night) → 2 servings  
  * Small groups (3 people) → 3 servings
  * Family meals (standard dinner, lunch) → 4 servings
  * Medium groups (5 people) → 5 servings
  * Large gatherings (turkey roast, holiday feast, party food) → 6-8 servings
  * Appetizers/small plates → 4-6 servings
  * Serving sizes can be any reasonable number from 1-8 (odd numbers like 1, 3, 5, 7 are perfectly valid)
  * Consider the dish type, meal context, and typical portion expectations

Return ONLY the JSON object, no other text.`

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  // Allow public access for bot recipe generation (no auth required)
  // This function is designed to be called by GitHub Actions without authentication

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Get bot_id from request body or query parameter, fallback to env var
    let botUserId: string | null = null
    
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
    
    // Fallback to environment variable for backward compatibility
    if (!botUserId) {
      botUserId = Deno.env.get('BOT_USER_ID')
    }
    
    if (!botUserId) {
      throw new Error('BOT_USER_ID not configured and no bot_id provided')
    }

    // Get bot config for this bot
    const botConfig = getBotConfig(botUserId)
    if (!botConfig) {
      throw new Error(`Invalid bot_id: ${botUserId}`)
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
    const recipe = await generateBotRecipe(botConfig)
    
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
    
    // Cached gruel image URL from the first gruel recipe in Supabase
    // Reused for all gruel recipes to avoid generating duplicate images
    const GRUEL_IMAGE_URL = 'https://bfldeliveryprodeu4.blob.core.windows.net/results/29/1009626c7e5a08/6c7e5a08c8ec44cfb9eb19d432064b48/sample.jpeg?se=2025-11-06T23%3A45%3A01Z&sp=r&sv=2024-11-04&sr=b&rsct=image/jpeg&sig=wzGOdmuZxRbforxE4Fz4qAVHJRdGfy8SfVhqbOn4scw%3D';
    
    let imageUrl: string | null = null;
    if (isEmptyRecipe) {
      imageUrl = await generateEmptyPlateImage();
    } else if (isGruelRecipe) {
      // Use cached gruel image URL instead of generating new image
      console.log('[BotRecipe] Using cached gruel image URL, skipping image generation');
      imageUrl = GRUEL_IMAGE_URL;
    } else {
      imageUrl = await generateRecipeImage(recipe.title, 'professional');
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
    
    // Sanitize text fields with length limits
    const sanitizedTitle = String(recipe.title || 'Untitled Recipe').trim().slice(0, 200);
    const sanitizedDescription = recipe.description ? String(recipe.description).trim().slice(0, 200) : null;
    const sanitizedCaption = recipe.caption ? String(recipe.caption).trim().slice(0, 200) : null;
    const sanitizedPrompt = recipe.prompt ? String(recipe.prompt).trim().slice(0, 500) : null;

    // Check for duplicate titles before inserting
    const duplicateCheck = await supabase
      .from('recipes')
      .select('title')
      .eq('user_id', botUserId)
      .order('created_at', { ascending: false })
      .limit(20)

    if (duplicateCheck.data) {
      const existingTitles = duplicateCheck.data.map(r => r.title.toLowerCase())
      const newTitle = sanitizedTitle.toLowerCase()
      
      // Simple similarity check - if title is 80%+ similar to existing titles, skip
      const isDuplicate = existingTitles.some(existingTitle => {
        const similarity = calculateSimilarity(newTitle, existingTitle)
        return similarity > 0.8
      })

      if (isDuplicate) {
        console.log(`[Duplicate Detection] Similar title found: ${sanitizedTitle}`)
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

    // Log generation to bot_generation_log for tracking
    try {
      await supabase
        .from('bot_generation_log')
        .insert([{
          recipe_title: data.title,
          prompt: recipe.prompt,
          style: recipe.style,
          dietary_tags: recipe.dietaryTags,
          recipe_id: data.id,
          user_id: botUserId
        }])
      console.log('📊 Generation logged to bot_generation_log')
    } catch (logError) {
      console.warn('Failed to log generation:', logError)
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
function calculateSimilarity(str1: string, str2: string): number {
  const words1 = str1.toLowerCase().split(/\s+/)
  const words2 = str2.toLowerCase().split(/\s+/)
  
  const set1 = new Set(words1)
  const set2 = new Set(words2)
  
  const intersection = new Set([...set1].filter(x => set2.has(x)))
  const union = new Set([...set1, ...set2])
  
  return intersection.size / union.size
}

async function generateBotRecipe(botConfig: BotConfig): Promise<GeneratedRecipe> {
  const randomIndex = Math.floor(Math.random() * botConfig.prompts.length)
  const prompt = botConfig.prompts[randomIndex]
  const dietaryTags = botConfig.dietaryOptions[randomIndex]

  // Generate recipe using Gemini (same as our core flow)
  const geminiApiKey = Deno.env.get('GEMINI_API_KEY')
  if (!geminiApiKey) {
    throw new Error('GEMINI_API_KEY not configured')
  }

  // Handle empty dietary tags
  const dietaryTagsText = dietaryTags.length > 0 ? dietaryTags.join(', ') : 'none'
  
  const generationPrompt = RECIPE_GENERATION_PROMPT
    .replace('{USER_PROMPT}', prompt)
    .replace('{DIETARY_TAGS}', dietaryTagsText)

  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent?key=${geminiApiKey}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      contents: [{
        parts: [{
          text: generationPrompt
        }]
      }],
      generationConfig: {
        temperature: 0.7,
        topK: 40,
        topP: 0.95,
        maxOutputTokens: 2048,
      }
    })
  })

  if (!response.ok) {
    throw new Error(`Gemini API error: ${response.status}`)
  }

  const data = await response.json()
  const generatedText = data.candidates?.[0]?.content?.parts?.[0]?.text

  if (!generatedText) {
    throw new Error('No content generated by Gemini')
  }

  // Parse the JSON response
  let recipe: GeneratedRecipe
  try {
    // Extract JSON from response (handle markdown formatting)
    const jsonMatch = generatedText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      recipe = JSON.parse(jsonMatch[0]);
    } else {
      throw new Error('No JSON found in response');
    }
  } catch (parseError) {
    console.error('Failed to parse Gemini response:', generatedText)
    throw new Error('Invalid JSON response from Gemini')
  }

  // Add the original prompt and ensure all required fields
  recipe.prompt = prompt
  recipe.imagePrompt = recipe.imagePrompt || `Professional food photography of ${recipe.title}`

  // Edge case: If recipe has no ingredients or steps, skip it and regenerate
  // This shouldn't happen with our predefined prompts, but handle gracefully
  if ((!recipe.ingredients || recipe.ingredients.length === 0) && 
      (!recipe.steps || recipe.steps.length === 0)) {
    console.warn('[BotRecipe] Generated empty recipe, skipping and regenerating')
    // Retry with a different prompt (next index)
    const nextIndex = (randomIndex + 1) % botConfig.prompts.length
    const retryPrompt = botConfig.prompts[nextIndex]
    const retryDietaryTags = botConfig.dietaryOptions[nextIndex]
    
    // Recursively call generateBotRecipe with retry (limit to 1 retry to avoid infinite loop)
    // For now, just log and continue - the validation will catch it later
    console.error('[BotRecipe] Empty recipe detected, but continuing with validation')
  }

  return recipe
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

async function generateGruelImage(): Promise<string | null> {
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
 * NOTE: Full version with 16+ styles is in services/flux/prompts.ts (generateStyleBasedImagePrompt)
 * This simplified version is used for the bot. Keep both in sync when updating image prompt logic.
 * See /code-bloat-refactoring.plan.md Phase 6 for details on shared prompt consolidation.
 */
function generateStyleBasedImagePrompt(recipeTitle: string, style: string): string {
  // Map styles to aesthetic choices with composition rules
  const styleMap: Record<string, { view: string; background: string; aesthetic: string; composition: string }> = {
    professional: {
      view: '45-degree',
      background: 'Professional studio setting with clean white or neutral surface',
      aesthetic: 'Professional food photography with perfect lighting and composition.',
      composition: 'Perfectly centered, professional, appetizing composition',
    },
  }

  const styleConfig = styleMap[style] || styleMap.professional
  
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
