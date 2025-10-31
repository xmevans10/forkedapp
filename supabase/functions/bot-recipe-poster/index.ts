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
    
    // Generate image using the same logic as our core flow
    // Use professional image style as default for bot-generated recipes
    const imageUrl = await generateRecipeImage(recipe.title, 'professional')
    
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
Dietary Restrictions: ${dietaryTags.join(', ')}

Guidelines:
- Create a delicious, well-balanced recipe
- Use appropriate cooking techniques based on the recipe type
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
    professional: {
      view: '45-degree',
      background: 'Professional studio setting with clean white or neutral surface',
      aesthetic: 'Professional food photography with perfect lighting and composition.',
      composition: 'Perfectly centered, professional, appetizing composition',
    },
    cartoon: {
      view: '45-degree',
      background: 'Bright, colorful illustrated background with cartoon elements',
      aesthetic: 'Vibrant illustrated food art with bold outlines and saturated colors. Fun, playful, and whimsical cartoon style.',
      composition: 'Centered, bold, illustrated composition with exaggerated proportions',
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

  const styleConfig = styleMap[style] || styleMap.comfort
  
  // Generate style-specific prompts with unique structures for each artistic approach
  if (style === 'cartoon') {
    return `Illustrated food art cartoon: ${recipeTitle}

STYLE: Digital illustration, bold outlines, vibrant colors, animated food aesthetic
TECHNIQUE: Vector art style with hand-drawn appeal, exaggerated proportions, whimsical charm

COMPOSITION:
- Bold, colorful background with cartoon landscape elements
- Dish depicted with playful exaggeration and personality
- Vibrant color palette with saturated, eye-catching hues
- Comic-style elements (shine effects, pop expressions)
- Expressive food characters and elements
- Fun, lighthearted energy throughout

LIGHTING:
- Bright, even cartoon lighting without realistic shadows
- Solid colors and clean fills instead of gradients
- Bold outlines separating all elements
- High contrast, vibrant color choices

VISUAL ELEMENTS:
- The dish as the cheerful main character
- Supporting food elements as playful companions
- Speech bubbles or decorative text elements optional
- Whimsical props and background scenery
- Rainbow or colorful patterns in background
- Starburst effects and motion lines

OUTPUT: High-energy, joyful illustrated food cartoon, perfect for children's books or fun social media`
  }
  
  if (style === 'disposable-camera') {
    return `Disposable camera snapshot: ${recipeTitle}

MEDIUM: Vintage 1990s point-and-shoot film photography, 35mm disposable camera
AESTHETIC: Nostalgic, grainy, imperfect, authentic disposable camera quality

FILM CHARACTERISTICS:
- Heavy grain and noise throughout image
- Washed out, faded color palette with color shifts
- Light leaks in corners (yellow, green, or pink tints)
- Vignetting around edges with darkened corners
- Soft focus and slightly blurry areas
- Uneven exposure and color casting
- Visible date stamp in corner (format: MM/DD/YY)

COMPOSITION:
- Off-center, casual snapshot framing (not perfectly composed)
- Imperfect white balance (warm or cool color cast)
- Slightly crooked or tilted horizon
- Random subject placement, not centered
- Accidental reflection or finger near edge possible

LIGHTING:
- Inconsistent, natural indoor or outdoor lighting
- Flat, unflattering light quality
- No professional fill lighting or softboxes
- Shadow and highlight clipping
- Color temperature shifts

PROPS & SETTING:
- Casual home kitchen or outdoor picnic setting
- Authentic vintage 1990s background elements
- Worn, lived-in surface textures
- Real household items scattered around
- No styled or artificial elements

OUTPUT: Authentic 1990s disposable camera photo, imperfect and wonderfully nostalgic`
  }
  
  if (style === 'sketchbook') {
    return `Detailed pencil sketch: ${recipeTitle}

MEDIUM: Graphite pencil drawing on textured paper, sketchbook page
TECHNIQUE: Hand-drawn, detailed line work with careful shading and crosshatching

DRAWING STYLE:
- Realistic detailed pencil rendering of the dish
- Visible pencil strokes and hatching lines
- Detailed crosshatching for shadows and depth
- Varied line weights (thicker outlines, lighter detail lines)
- Careful attention to texture (fabric weave, surface texture, ingredient detail)

COMPOSITION:
- Centered dish occupying 60-70% of the page
- Sketched background with light detail work
- Annotations or recipe notes visible around edges
- Page edges and paper texture visible
- Slight wear marks, smudges, or eraser marks authentic to sketchbook

SHADING:
- Gradual tonal transitions using pencil shading
- Significant shadow areas rendered with crosshatching
- Careful highlight preservation (white paper showing through)
- Dimensional, sculptural quality to the rendering
- Deep shadow areas with layered hatching

DETAILS:
- Individual ingredients visible with careful detail
- Realistic food texture rendering (crust, moisture, texture)
- Sketched utensils and props around the dish
- Light background elements sketched lightly
- Authentic sketchbook page with visible spiral binding or edge wear

OUTPUT: Beautiful detailed pencil sketch as if from a chef's sketchbook, artistic and technically proficient`
  }
  
  if (style === 'polaroid') {
    return `Instant film Polaroid: ${recipeTitle}

MEDIUM: Instant Polaroid film photograph, SX-70 or 600 film stock
AESTHETIC: Nostalgic 1980s instant photography, authentic Polaroid characteristics

POLAROID FEATURES:
- Thick white border frame (typical Polaroid white frame 3-4mm)
- Slightly faded, vintage color palette
- Warm color cast with red/orange color shift
- Soft, dreamlike focus with slight blur
- Vignetting with darker edges
- Visible film grain and texture
- Color separation/shifting at edges (cyan/magenta fringing possible)
- Handwritten caption in white margin (date, location, or note)

COMPOSITION:
- Centered subject on the film area
- Casual snapshot quality
- White border dominates lower portion of image
- Imperfect framing, slightly tilted
- Authentic snapshot feel, not overly composed

LIGHTING:
- Warm, diffused indoor lighting (flash-lit look)
- Soft transitions without harsh shadows
- Slight overexposure giving dreamy quality
- Color cast toward warm yellows/oranges
- No professional lighting

SETTING:
- Casual home kitchen or diner setting
- Vintage 1980s props and decor visible
- Nostalgic background elements
- Real, lived-in environment
- Polaroid-era aesthetic throughout

OUTPUT: Authentic vintage Polaroid instant film photo from the 1980s, warm nostalgic feeling`
  }
  
  if (style === 'watercolor') {
    return `Watercolor food painting: ${recipeTitle}

MEDIUM: Watercolor paint on paper, loose artistic technique
TECHNIQUE: Transparent washes, wet-on-wet blending, flowing color transitions

PAINTING STYLE:
- Loose, expressive brushwork (not overly detailed)
- Transparent watercolor washes and layers
- Soft color bleeding and gradual transitions between hues
- Visible brushstrokes with organic, flowing quality
- Strategic use of white paper showing through translucent color

COLOR APPROACH:
- Harmonious, soft color palette
- Color washes blending into one another
- Subtle color transitions and gradations
- Watercolor sparkle and luminosity
- Some areas left minimal or sketchy for artistic effect

COMPOSITION:
- Organic, natural composition (not strictly centered)
- Flowing arrangement of food elements
- Background suggests environment rather than defining it
- Artistic negative space with visible paper
- Balanced but painterly arrangement

DETAILS:
- Dish rendered with gestural brushwork
- Ingredients suggested rather than photorealistic
- Delicate food texture suggested with light washes
- Minimal but effective line work for definition
- Atmospheric, dreamy quality overall

LIGHTING:
- Soft, diffused watercolor lighting
- Luminous quality with color translucency
- Shadows rendered as color rather than dark tones
- Atmospheric perspective with color temperature shifts
- Gentle, painterly light

OUTPUT: Beautiful loose watercolor painting of the dish, artistic and fluid with soft color transitions`
  }
  
  if (style === 'vintage') {
    return `1970s retro food magazine photography: ${recipeTitle}

ERA: 1970s food photography, magazine editorial style
AESTHETIC: Warm, earthy, nostalgic 70s color palette and styling

COLOR PALETTE:
- Warm muted tones: burnt orange, olive green, mustard yellow, rust
- Faded, slightly desaturated colors (not bright or punchy)
- Warm color temperature throughout
- Earth tones and natural hues
- Avocado, harvest gold, brown tones prominent
- Film stock warmth and slight color shift

STYLING:
- 1970s props and dishware (pottery, wooden items, macrame)
- Wood grain surfaces and natural materials
- Retro kitchen linens and textured fabrics
- Vintage plant or flower arrangements
- Period-appropriate cooking equipment visible
- Warm wooden furniture and surfaces

COMPOSITION:
- Styled arrangement with intentional placement
- Slightly overhead or 45-degree angle
- Generous props and surrounding elements
- Warm, inviting, homey arrangement
- Magazine-quality but with 70s aesthetic
- Food presented in appetizing 1970s style

LIGHTING:
- Warm, diffused studio lighting (classic 70s style)
- Soft fill light creating gentle shadows
- Warm color temperature throughout
- Natural window light filtered through fabrics
- No harsh shadows, warm overall tone
- Vintage color grading with warm cast

PHOTOGRAPHY STYLE:
- Professional magazine photography quality
- Slightly soft focus for dreamy 70s feel
- Warm film stock simulation
- Depth of field with selective focus
- Vintage photography grain and texture

OUTPUT: Gorgeous 1970s-style food magazine photography with warm, nostalgic, earthy aesthetic`
  }
  
  if (style === 'minimalist') {
    return `Minimalist food photography: ${recipeTitle}

STYLE: Extreme minimalism, maximum whitespace, zen aesthetic
PHILOSOPHY: Less is more, focus entirely on the subject, clean and stark

COMPOSITION:
- Dish placed in expansive negative white space
- Massive empty areas around the food (70%+ of frame)
- Off-center placement (rule of thirds) in minimal space
- Simple, uncluttered arrangement
- Every element serves a purpose, nothing extra
- Generous breathing room around subject

BACKGROUND:
- Pure white or light neutral (off-white, pale gray)
- Completely featureless, smooth background
- No props, decorations, or surrounding elements
- Stark, clean, infinite white void
- No distracting elements whatsoever

LIGHTING:
- High-key lighting, very bright overall
- Minimal shadows or completely shadowless
- Soft, even, diffused studio light
- Clean, clinical illumination
- No dramatic shadows or depth shadows
- Bright enough to nearly wash out detail

FOCUS:
- Razor sharp focus on the dish only
- Minimal depth of field (nearly everything in focus)
- Clean, crisp details on the food
- No blur or atmospheric effects
- Technical perfection and clarity
- Every ingredient detail visible

THE DISH:
- Perfectly presented, elegant arrangement
- Clean presentation with minimal styling
- Realistic food render, but isolated
- Simple, beautiful plating
- Architectural quality to presentation
- Refined, sophisticated simplicity

OUTPUT: Stark, beautiful minimalist food photography with maximum whitespace and pure white void, zen-like and meditative`
  }

  // Default prompt for other styles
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
