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

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const botUserId = Deno.env.get('BOT_USER_ID')
    if (!botUserId) {
      throw new Error('BOT_USER_ID not configured')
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

async function generateBotRecipe(): Promise<GeneratedRecipe> {
  // Use the same prompt structure as our core flow
  const prompts = [
    "Make me a tasty dinner",
    "Chill healthy snack",
    "Easy to make dessert.",
    "Power lunch",
    "Boujee and luxurious dinner recipe"
  ]

  const styles = ['comfort', 'fusion', 'healthy', 'street', 'fine']
  const dietaryOptions = [
    ['keto', 'paleo', 'dairy-free'],
    ['vegetarian', 'gluten-free'],
    ['low-carb', 'high-protein'],
    ['vegan', 'nut-free'],
    ['pescatarian', 'low-sodium']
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

async function generateRecipeImage(recipeTitle: string, _style: string): Promise<string | null> {
  try {
    const bflApiKey = Deno.env.get('BFL_API_KEY')
    if (!bflApiKey) {
      console.warn('BFL_API_KEY not configured, skipping image generation')
      return null
    }

    // Randomly select from 5 different photography templates
    const templates = [
      // Template 1: Original Rustic Wood (warm browns)
      `Professional food photography: ${recipeTitle}

LAYOUT:
- View: 45-degree
- Background: Rustic wooden table with warm tones and natural grain
- Lighting: Natural window lighting with soft diffusion, creating gentle highlights and shadows
- Style: Photorealistic, appetizing, professional food photography aesthetic
- Shadows: Soft and dimensional, enhancing depth and texture
- Focus: Sharp focus on the dish with slight background blur
- Depth: Shallow depth of field emphasizing the main dish

DISH:
- Presentation: Artfully plated with attention to color, texture, and composition
- Plate: Appropriate dishware for the style (rustic, elegant, casual, or modern)
- Contents: ${recipeTitle} with visible key ingredients
- Arrangement: Thoughtfully composed to showcase the dish's best qualities
- Garnish: Fresh herbs or complementary garnish that enhances visual appeal
- Temperature: Steam or freshness indicators if appropriate

ENVIRONMENT:
- Surface: Rustic wooden table with warm tones and natural grain
- Props: Complementary ingredients, utensils, or serving pieces that tell the dish's story
- Aesthetic: Cozy, inviting, and homestyle. Evokes warmth and nostalgia.
- Action: Natural styling that suggests the dish is ready to be enjoyed

CAMERA:
- Framing: Close to medium shot emphasizing the dish while showing context
- Focus: Main dish in sharp focus with artistic bokeh in background

High-resolution, photorealistic, professional food photography quality, appetizing presentation, Instagram-worthy aesthetic.`,

      // Template 2: Rose/Gold Dominant
      `Professional food photography: ${recipeTitle}

LAYOUT:
- View: 45-degree
- Background: Elegant marble surface with rose gold accents and warm metallic tones
- Lighting: Soft, warm lighting with golden hour ambiance and gentle rose-tinted shadows
- Style: Luxurious, sophisticated, Instagram-worthy food photography
- Shadows: Soft and dimensional with warm rose-gold undertones
- Focus: Sharp focus on the dish with artistic bokeh in background
- Depth: Shallow depth of field emphasizing the main dish

DISH:
- Presentation: Artfully plated with attention to color, texture, and composition
- Plate: Elegant dishware with rose gold or warm metallic accents
- Contents: ${recipeTitle} with visible key ingredients
- Arrangement: Thoughtfully composed to showcase the dish's best qualities
- Garnish: Fresh herbs or complementary garnish that enhances visual appeal
- Temperature: Steam or freshness indicators if appropriate

ENVIRONMENT:
- Surface: Elegant marble or rose gold surface with warm metallic tones
- Props: Rose gold utensils, elegant serving pieces, warm metallic accents
- Aesthetic: Luxurious, romantic, and sophisticated. Evokes elegance and warmth.
- Action: Natural styling that suggests the dish is ready to be enjoyed

CAMERA:
- Framing: Close to medium shot emphasizing the dish while showing context
- Focus: Main dish in sharp focus with artistic bokeh in background

High-resolution, photorealistic, professional food photography quality, appetizing presentation, Instagram-worthy aesthetic.`,

      // Template 3: Navy Blue Dominant
      `Professional food photography: ${recipeTitle}

LAYOUT:
- View: 45-degree
- Background: Deep navy blue surface with sophisticated dark tones and elegant contrast
- Lighting: Cool, professional lighting with subtle blue undertones and clean shadows
- Style: Modern, sophisticated, professional food photography
- Shadows: Clean and dimensional with cool blue undertones
- Focus: Sharp focus on the dish with slight background blur
- Depth: Shallow depth of field emphasizing the main dish

DISH:
- Presentation: Artfully plated with attention to color, texture, and composition
- Plate: Modern dishware with navy blue or dark elegant accents
- Contents: ${recipeTitle} with visible key ingredients
- Arrangement: Thoughtfully composed to showcase the dish's best qualities
- Garnish: Fresh herbs or complementary garnish that enhances visual appeal
- Temperature: Steam or freshness indicators if appropriate

ENVIRONMENT:
- Surface: Deep navy blue surface with sophisticated dark tones
- Props: Navy blue accents, modern serving pieces, elegant dark elements
- Aesthetic: Modern, sophisticated, and professional. Evokes elegance and refinement.
- Action: Natural styling that suggests the dish is ready to be enjoyed

CAMERA:
- Framing: Close to medium shot emphasizing the dish while showing context
- Focus: Main dish in sharp focus with artistic bokeh in background

High-resolution, photorealistic, professional food photography quality, appetizing presentation, Instagram-worthy aesthetic.`,

      // Template 4: Sage Green Dominant
      `Professional food photography: ${recipeTitle}

LAYOUT:
- View: 45-degree
- Background: Natural sage green surface with organic textures and earthy tones
- Lighting: Soft, natural lighting with gentle green undertones and organic shadows
- Style: Fresh, natural, organic food photography aesthetic
- Shadows: Soft and dimensional with natural green undertones
- Focus: Sharp focus on the dish with slight background blur
- Depth: Shallow depth of field emphasizing the main dish

DISH:
- Presentation: Artfully plated with attention to color, texture, and composition
- Plate: Natural dishware with sage green or earthy accents
- Contents: ${recipeTitle} with visible key ingredients
- Arrangement: Thoughtfully composed to showcase the dish's best qualities
- Garnish: Fresh herbs or complementary garnish that enhances visual appeal
- Temperature: Steam or freshness indicators if appropriate

ENVIRONMENT:
- Surface: Natural sage green surface with organic textures and earthy tones
- Props: Sage green accents, natural serving pieces, organic elements
- Aesthetic: Fresh, natural, and organic. Evokes health and vitality.
- Action: Natural styling that suggests the dish is ready to be enjoyed

CAMERA:
- Framing: Close to medium shot emphasizing the dish while showing context
- Focus: Main dish in sharp focus with artistic bokeh in background

High-resolution, photorealistic, professional food photography quality, appetizing presentation, Instagram-worthy aesthetic.`,

      // Template 5: Flame Orange Dominant
      `Professional food photography: ${recipeTitle}

LAYOUT:
- View: 45-degree
- Background: Vibrant orange surface with warm, energetic tones and dynamic contrast
- Lighting: Warm, energetic lighting with orange undertones and dynamic shadows
- Style: Bold, vibrant, energetic food photography
- Shadows: Dynamic and dimensional with warm orange undertones
- Focus: Sharp focus on the dish with slight background blur
- Depth: Shallow depth of field emphasizing the main dish

DISH:
- Presentation: Artfully plated with attention to color, texture, and composition
- Plate: Vibrant dishware with orange or warm energetic accents
- Contents: ${recipeTitle} with visible key ingredients
- Arrangement: Thoughtfully composed to showcase the dish's best qualities
- Garnish: Fresh herbs or complementary garnish that enhances visual appeal
- Temperature: Steam or freshness indicators if appropriate

ENVIRONMENT:
- Surface: Vibrant orange surface with warm, energetic tones
- Props: Orange accents, energetic serving pieces, warm dynamic elements
- Aesthetic: Bold, vibrant, and energetic. Evokes energy and excitement.
- Action: Natural styling that suggests the dish is ready to be enjoyed

CAMERA:
- Framing: Close to medium shot emphasizing the dish while showing context
- Focus: Main dish in sharp focus with artistic bokeh in background

High-resolution, photorealistic, professional food photography quality, appetizing presentation, Instagram-worthy aesthetic.`
    ];

    // Randomly select a template
    const randomTemplateIndex = Math.floor(Math.random() * templates.length);
    const imagePrompt = templates[randomTemplateIndex];

    console.log('[Flux] Creating image generation request...')
    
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