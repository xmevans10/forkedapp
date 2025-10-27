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

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  // Allow public access for bot recipe generation (no auth required)
  // This function is designed to be called by GitHub Actions without authentication
  console.log('[Bot Recipe Poster] Function called without auth requirement')

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const botUserId = Deno.env.get('BOT_USER_ID')
    if (!botUserId) {
      throw new Error('BOT_USER_ID not configured')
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
        console.log(`[Cooldown] Skipping generation - last generation was ${Math.round(minutesDiff)} minutes ago`)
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

    // Generate a random recipe using the same logic as our core flow
    const recipe = await generateBotRecipe()
    
    // CRITICAL DEBUG: Log recipe generation result
    console.log('[Edge Function] RECIPE GENERATED:', {
      title: recipe.title,
      ingredients: recipe.ingredients,
      steps: recipe.steps,
      ingredientsType: typeof recipe.ingredients,
      stepsType: typeof recipe.steps,
      ingredientsIsArray: Array.isArray(recipe.ingredients),
      stepsIsArray: Array.isArray(recipe.steps),
      firstIngredient: recipe.ingredients?.[0],
      firstStep: recipe.steps?.[0],
      firstStepType: typeof recipe.steps?.[0],
      rawStepsString: JSON.stringify(recipe.steps)
    });
    
    // Generate image using the same logic as our core flow
    const imageUrl = await generateRecipeImage(recipe.title, recipe.style)
    
    // CRITICAL DEBUG: Log image generation result
    console.log('[Edge Function] IMAGE GENERATION:', {
      imageUrl,
      imageUrlType: typeof imageUrl,
      hasImageUrl: !!imageUrl
    });

    // Apply data adapter - coerce strings, default blanks, map steps to RecipeStep[] format
    // This mirrors the logic from utils/validation.ts:246-263
    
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
    const sanitizedDescription = recipe.description ? String(recipe.description).trim().slice(0, 500) : null;
    const sanitizedCaption = recipe.caption ? String(recipe.caption).trim().slice(0, 200) : null;
    const sanitizedPrompt = recipe.prompt ? String(recipe.prompt).trim().slice(0, 500) : null;
    
    // CRITICAL DEBUG: Log data adapter results
    console.log('[Edge Function] DATA ADAPTER RESULTS:', {
      originalIngredients: recipe.ingredients,
      sanitizedIngredients: sanitizedIngredients,
      originalSteps: recipe.steps,
      sanitizedSteps: sanitizedSteps,
      originalTitle: recipe.title,
      sanitizedTitle: sanitizedTitle,
      imageUrl: imageUrl
    });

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
      
      // Simple similarity check - if title is 80%+ similar to existing titles, regenerate
      const isDuplicate = existingTitles.some(existingTitle => {
        const similarity = calculateSimilarity(newTitle, existingTitle)
        return similarity > 0.8
      })

      if (isDuplicate) {
        console.log(`[Duplicate Detection] Found similar title, regenerating recipe...`)
        // For now, just log the duplicate and continue - in production, you might want to regenerate
        console.log(`[Duplicate Detection] Similar title found: ${sanitizedTitle}`)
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

    // CRITICAL DEBUG: Log database insert result
    console.log('[Edge Function] DATABASE INSERT RESULT:', {
      success: true,
      recipeId: data.id,
      title: data.title,
      ingredients: data.ingredients,
      steps: data.steps,
      imageUrl: data.image_url,
      ingredientsType: typeof data.ingredients,
      stepsType: typeof data.steps,
      ingredientsIsArray: Array.isArray(data.ingredients),
      stepsIsArray: Array.isArray(data.steps),
      firstIngredient: data.ingredients?.[0],
      firstStep: data.steps?.[0],
      firstStepType: typeof data.steps?.[0],
      firstStepKeys: data.steps?.[0] ? Object.keys(data.steps[0]) : 'N/A',
      rawStepsString: JSON.stringify(data.steps)
    });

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

async function generateBotRecipe(): Promise<GeneratedRecipe> {
  // Expanded prompt variety for diverse recipe generation (synced with bot-recipe-generator.ts)
  const prompts = [
    "Create a fusion dinner recipe that serves 4 people. Make it mild spice level and suitable as a main. Dietary considerations: keto, paleo, dairy-free. Make it creative, delicious, and shareable on social media.",
    "Create a comfort food recipe that serves 6 people. Make it easy difficulty and suitable as a main. Dietary considerations: vegetarian, gluten-free. Make it hearty, satisfying, and perfect for a family dinner.",
    "Create a healthy lunch recipe that serves 2 people. Make it medium difficulty and suitable as a main. Dietary considerations: low-carb, high-protein. Make it nutritious, flavorful, and perfect for meal prep.",
    "Create a street snack recipe that serves 3 people. Make it easy difficulty and suitable as an appetizer. Dietary considerations: vegan, nut-free. Make it crispy, flavorful, and perfect for sharing.",
    "Create a fine dinner recipe that serves 4 people. Make it medium difficulty and suitable as a main. Dietary considerations: pescatarian, low-sodium. Make it elegant, sophisticated, and restaurant-quality.",
    "Create a weekend brunch recipe that serves 4 people. Make it easy difficulty and suitable as a main. Dietary considerations: vegetarian, gluten-free. Make it indulgent, satisfying, and perfect for lazy weekend mornings.",
    "Create a quick weeknight meal that serves 4 people. Make it easy difficulty and suitable as a main. Dietary considerations: omnivore, no restrictions. Make it fast, flavorful, and perfect for busy families.",
    "Create a holiday feast recipe that serves 8 people. Make it medium difficulty and suitable as a main. Dietary considerations: omnivore, no restrictions. Make it impressive, celebratory, and perfect for special occasions.",
    "Create a BBQ and grilling recipe that serves 6 people. Make it easy difficulty and suitable as a main. Dietary considerations: omnivore, no restrictions. Make it smoky, charred, and perfect for outdoor cooking.",
    "Create a Mediterranean recipe that serves 4 people. Make it easy difficulty and suitable as a main. Dietary considerations: mediterranean diet, olive oil. Make it fresh, healthy, and bursting with Mediterranean flavors.",
    "Create an Asian fusion recipe that serves 4 people. Make it medium difficulty and suitable as a main. Dietary considerations: asian-inspired, umami-rich. Make it bold, aromatic, and perfect for adventurous eaters.",
    "Create a Latin American recipe that serves 4 people. Make it medium difficulty and suitable as a main. Dietary considerations: latin flavors, spicy. Make it vibrant, colorful, and full of authentic Latin American taste.",
    "Create a baked goods recipe that serves 8 people. Make it medium difficulty and suitable as a dessert. Dietary considerations: vegetarian, gluten-free. Make it sweet, indulgent, and perfect for sharing.",
    "Create a smoothie bowl recipe that serves 2 people. Make it easy difficulty and suitable as breakfast. Dietary considerations: vegan, superfoods. Make it colorful, nutritious, and Instagram-worthy.",
    "Create a soup and stew recipe that serves 6 people. Make it easy difficulty and suitable as a main. Dietary considerations: comfort food, warming. Make it hearty, comforting, and perfect for cold weather.",
    "Create a pasta dish recipe that serves 4 people. Make it easy difficulty and suitable as a main. Dietary considerations: italian-inspired, carb-friendly. Make it creamy, satisfying, and perfect for pasta lovers.",
    "Create a one-pot meal recipe that serves 4 people. Make it easy difficulty and suitable as a main. Dietary considerations: convenient, minimal cleanup. Make it simple, flavorful, and perfect for busy cooks.",
    "Create a meal prep recipe that serves 6 people. Make it easy difficulty and suitable as a main. Dietary considerations: make-ahead, freezer-friendly. Make it practical, nutritious, and perfect for weekly planning.",
    "Create a kids-friendly recipe that serves 4 people. Make it easy difficulty and suitable as a main. Dietary considerations: kid-approved, fun presentation. Make it simple, colorful, and perfect for picky eaters.",
    "Create a date night recipe that serves 2 people. Make it medium difficulty and suitable as a main. Dietary considerations: romantic, impressive. Make it elegant, delicious, and perfect for special evenings."
  ]

  const styles = ['comfort', 'fusion', 'healthy', 'street', 'fine', 'mediterranean', 'asian', 'latin', 'italian', 'french', 'bbq', 'baked', 'raw', 'soup', 'pasta', 'one-pot']
  const dietaryOptions = [
    ['keto', 'paleo', 'dairy-free'],
    ['vegetarian', 'gluten-free'],
    ['low-carb', 'high-protein'],
    ['vegan', 'nut-free'],
    ['pescatarian', 'low-sodium'],
    ['keto', 'dairy-free'],
    ['paleo', 'whole30'],
    ['vegetarian', 'soy-free'],
    ['vegan', 'gluten-free'],
    ['omnivore', 'no-restrictions'],
    ['mediterranean-diet', 'olive-oil'],
    ['asian-inspired', 'umami-rich'],
    ['latin-flavors', 'spicy'],
    ['italian-inspired', 'herbs'],
    ['french-cuisine', 'elegant'],
    ['bbq-style', 'smoky'],
    ['baked-goods', 'sweet'],
    ['raw-food', 'fresh'],
    ['soup-stew', 'comfort'],
    ['pasta-dish', 'creamy']
  ]

  const randomIndex = Math.floor(Math.random() * prompts.length)
  const prompt = prompts[randomIndex]
  const style = styles[randomIndex]
  const dietaryTags = dietaryOptions[randomIndex]

  // Generate recipe using Gemini (same as our core flow)
  const geminiApiKey = Deno.env.get('GEMINI_API_KEY')
  if (!geminiApiKey) {
    throw new Error('GEMINI_API_KEY not configured')
  }

  const generationPrompt = `You are a professional chef and recipe developer. Generate a complete recipe based on the user's request.

IMPORTANT: Return ONLY valid JSON in this exact format:
{
  "title": "Recipe Title",
  "description": "Brief description of the dish",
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

User Request: ${prompt}
Style: ${style}
Dietary Restrictions: ${dietaryTags.join(', ')}

Guidelines:
- Create a delicious, well-balanced recipe
- Use appropriate cooking techniques for the style
- Include exact measurements and clear instructions
- Make the imagePrompt descriptive for food photography
- Ensure all ingredients are commonly available
- Consider prep and cook times realistically
- Make it accessible for home cooks
- Assign difficulty level: "easy" (simple ingredients, basic techniques), "medium" (moderate complexity), or "hard" (advanced techniques, many steps)
- INTELLIGENT SERVING SIZE: Determine appropriate servings based on the recipe type and context:
  * Individual items (ice cream sundae, midnight snack, single dessert) → 1 serving
  * Romantic/intimate meals (dinner for two, date night) → 2 servings  
  * Family meals (standard dinner, lunch) → 4 servings
  * Large gatherings (turkey roast, holiday feast, party food) → 6-8 servings
  * Appetizers/small plates → 4-6 servings
  * Consider the dish type, meal context, and typical portion expectations

Return ONLY the JSON object, no other text.`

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
  recipe.imagePrompt = recipe.imagePrompt || `Professional food photography: ${recipe.title}`

  return recipe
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
    
    console.log(`[Flux] Generating image for ${style} style recipe: ${recipeTitle}`)
    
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
    console.log(`[Flux] Request created with ID: ${id}`)

    // Poll for the result
    return await pollForFluxResult(polling_url, id, bflApiKey)

  } catch (error) {
    console.error('Image generation failed:', error)
    return null
  }
}

/**
 * Generate style-specific image prompt with enhanced composition rules
 * Matches the enhanced flux.ts template system with 16 styles
 */
function generateStyleBasedImagePrompt(recipeTitle: string, style: string): string {
  // Map styles to aesthetic choices with composition rules (synced with flux.ts)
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
  }

  const styleConfig = styleMap[style] || styleMap.comfort
  
  return `Professional food photography: ${recipeTitle}

LAYOUT:
- View: ${styleConfig.view}
- Background: ${styleConfig.background}
- Lighting: Natural window lighting with soft diffusion, creating gentle highlights and shadows
- Style: Photorealistic, appetizing, professional food photography aesthetic
- Shadows: Soft and dimensional, enhancing depth and texture
- Focus: Sharp focus on the dish with slight background blur
- Depth: Shallow depth of field emphasizing the main dish
- Balance: Equal negative space on all sides of the dish for perfect composition

COMPOSITION:
- Primary Subject: Dish centered in frame, occupying 60-70% of image area
- Balance: Equal negative space on all sides of the dish
- Rule of Thirds: Main focal point at center intersection
- Symmetry: Balanced composition with dish as clear focal point
- Orientation: Dish positioned at center of frame, not off to sides
- Centering: Subject perfectly centered both horizontally and vertically

DISH:
- Presentation: Artfully plated with attention to color, texture, and composition
- Plate: Appropriate dishware for the style (rustic, elegant, casual, or modern)
- Contents: ${recipeTitle} with visible key ingredients
- Arrangement: Thoughtfully composed to showcase the dish's best qualities
- Garnish: Fresh herbs or complementary garnish that enhances visual appeal
- Temperature: Steam or freshness indicators if appropriate

ENVIRONMENT:
- Surface: ${styleConfig.background}
- Props: Complementary ingredients, utensils, or serving pieces that tell the dish's story
- Aesthetic: ${styleConfig.aesthetic}
- Action: Natural styling that suggests the dish is ready to be enjoyed

CAMERA:
- Framing: Medium shot with dish centered and occupying 60-70% of frame
- Positioning: Subject centered both horizontally and vertically
- Focus: Main dish in sharp focus with artistic bokeh in background
- Angle: 45-degree angle from directly above, maintaining centered composition
- Centering: Perfectly centered composition with equal space on all sides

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
      console.log(`[Flux] Polling attempt ${attempts}, status: ${status}`)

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
    console.log('[Storage] Downloading image from signed URL...')
    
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