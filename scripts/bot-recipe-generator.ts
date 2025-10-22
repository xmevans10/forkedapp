/**
 * Bot Recipe Generator Script
 * Generates and posts random recipes using the Forked Bot account
 */

// Setup Supabase client for Node.js (avoid expo imports)
import { createClient } from '@supabase/supabase-js';
import { GoogleGenerativeAI } from '@google/generative-ai';
import axios from 'axios';

// Initialize Supabase with environment variables
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const geminiApiKey = process.env.GEMINI_API_KEY || '';
const bflApiKey = process.env.BFL_API_KEY || '';
const botUserId = process.env.BOT_USER_ID || '';

if (!supabaseUrl || !supabaseServiceRoleKey) {
  console.error('❌ Missing Supabase URL or SUPABASE_SERVICE_ROLE_KEY in environment');
  process.exit(1);
}

if (!geminiApiKey) {
  console.error('❌ Missing GEMINI_API_KEY in environment');
  process.exit(1);
}

if (!bflApiKey) {
  console.error('❌ Missing BFL_API_KEY in environment');
  process.exit(1);
}

if (!botUserId) {
  console.error('❌ Missing BOT_USER_ID in environment');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

// Recipe generation types
interface GeneratedRecipe {
  title: string;
  description: string;
  caption: string;
  ingredients: Array<{ amount: string; item: string; unit?: string }>;
  steps: string[];
  prepTime: number;
  cookTime: number;
  servings: number;
  style: string;
  dietaryTags: string[];
  difficulty: 'easy' | 'medium' | 'hard';
  mealType: string;
  spiceLevel: string;
  courseType: string;
  customTags: string[];
}

// Recipe styles
const RECIPE_STYLES = [
  { id: 'italian', name: 'Italian' },
  { id: 'asian', name: 'Asian' },
  { id: 'mexican', name: 'Mexican' },
  { id: 'comfort', name: 'Comfort Food' },
  { id: 'healthy', name: 'Healthy' },
  { id: 'quick', name: 'Quick & Easy' },
  { id: 'fancy', name: 'Fine Dining' },
];

const DIETARY_TAGS = [
  { id: 'vegan', name: 'Vegan' },
  { id: 'vegetarian', name: 'Vegetarian' },
  { id: 'gluten-free', name: 'Gluten-Free' },
  { id: 'dairy-free', name: 'Dairy-Free' },
  { id: 'nut-free', name: 'Nut-Free' },
  { id: 'low-carb', name: 'Low-Carb' },
];

// Random recipe prompts for variety
const RECIPE_PROMPTS = [
  'a delicious comfort food perfect for dinner',
  'a healthy and nutritious breakfast option',
  'a quick and easy weeknight meal',
  'an elegant dinner party main course',
  'a satisfying lunch with bold flavors',
  'a light and refreshing summer dish',
  'a hearty winter warming recipe',
  'a colorful vegetable-forward meal',
  'a protein-packed post-workout dish',
  'a family-friendly crowd-pleaser',
  'a gourmet brunch specialty',
  'a spicy and flavorful creation',
  'a sweet and savory fusion dish',
  'a classic recipe with a modern twist',
  'a budget-friendly meal for any occasion',
  'a restaurant-quality dish made easy',
  'a Mediterranean-inspired delight',
  'a one-pot wonder for easy cleanup',
  'a colorful bowl packed with nutrition',
  'a creative leftovers transformation',
];

/**
 * Get a random item from an array
 */
function getRandomItem<T>(array: T[]): T {
  return array[Math.floor(Math.random() * array.length)];
}

/**
 * Get random dietary tags (0-2 tags)
 */
function getRandomDietaryTags(): string[] {
  const numTags = Math.floor(Math.random() * 3); // 0, 1, or 2 tags
  const availableTags = [...DIETARY_TAGS];
  const selectedTags: string[] = [];

  for (let i = 0; i < numTags; i++) {
    if (availableTags.length === 0) break;
    const tag = getRandomItem(availableTags);
    selectedTags.push(tag.id);
    // Remove tag to avoid duplicates
    const index = availableTags.indexOf(tag);
    availableTags.splice(index, 1);
  }

  return selectedTags;
}

/**
 * Flux API types
 */
interface FluxResponse {
  id: string;
  polling_url: string;
  status: string;
}

interface FluxResult {
  status: 'Ready' | 'Error' | 'Failed' | 'Processing';
  result?: {
    sample: string;
  };
  error?: string;
}

/**
 * Generate an image using Flux API
 */
async function generateFluxImage(recipeTitle: string, style: string): Promise<{ success: boolean; imageUrl?: string; error?: string }> {
  try {
    const prompt = `Professional food photography: ${recipeTitle}

LAYOUT:
- View: 45-degree angle
- Background: Clean, appetizing surface appropriate for ${style} cuisine
- Lighting: Natural window lighting with soft diffusion
- Style: Photorealistic, appetizing, professional food photography

DISH:
- Presentation: Artfully plated with attention to color and texture
- Plate: Appropriate dishware for the style
- Contents: ${recipeTitle} with visible key ingredients
- Garnish: Fresh herbs or complementary garnish

CAMERA:
- Framing: Close to medium shot emphasizing the dish
- Focus: Main dish in sharp focus with artistic bokeh in background

High-resolution, photorealistic, professional food photography quality, appetizing presentation, Instagram-worthy aesthetic.`;

    console.log('\n🎨 Generating image with Flux...');
    
    // Create generation request
    const response = await axios.post<FluxResponse>(
      'https://api.bfl.ai/v1/flux-pro-1.1',
      {
        prompt,
        width: 1024,
        height: 1024,
        output_format: 'jpeg',
        prompt_upsampling: false,
        safety_tolerance: 2,
      },
      {
        headers: {
          'accept': 'application/json',
          'x-key': bflApiKey,
          'Content-Type': 'application/json',
        },
      }
    );

    const { id, polling_url } = response.data;
    console.log(`   Request created with ID: ${id}`);

    // Poll for result
    const maxAttempts = 60;
    let attempts = 0;

    while (attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 500));
      attempts++;

      const pollResponse = await axios.get<FluxResult>(polling_url, {
        headers: {
          'accept': 'application/json',
          'x-key': bflApiKey,
        },
      });

      const { status, result, error } = pollResponse.data;

      if (status === 'Ready' && result?.sample) {
        console.log('   ✅ Image generated successfully');
        return { success: true, imageUrl: result.sample };
      } else if (status === 'Error' || status === 'Failed') {
        console.error(`   ❌ Image generation failed: ${error || 'Unknown error'}`);
        return { success: false, error: error || 'Image generation failed' };
      }

      // Continue polling if still processing
    }

    console.error(`   ❌ Image generation timed out after ${maxAttempts} attempts`);
    return { success: false, error: 'Image generation timed out' };

  } catch (error) {
    console.error('   ❌ Error generating image:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
  }
}


/**
 * Generate recipe using the app's pattern but adapted for Node.js
 * This mimics the app's generateRecipeWithQuotaCheck flow
 */
async function generateRecipeWithAppPattern(prompt: string, style: string, dietaryTags: string[], servings: number): Promise<GeneratedRecipe> {
  const genAI = new GoogleGenerativeAI(geminiApiKey);
  const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });

  const fullPrompt = `You are a professional chef. Generate a recipe based on the request.

IMPORTANT: Return ONLY valid JSON:
{
  "title": "Recipe Title",
  "description": "Brief description (2-3 sentences)",
  "caption": "Short 1-2 sentence catchy description for social media",
  "ingredients": [{"amount": "1 cup", "item": "ingredient name", "unit": "cups"}],
  "steps": ["First step", "Second step"],
  "prepTime": 15,
  "cookTime": 30,
  "servings": 4,
  "style": "style name",
  "dietaryTags": ["tag1"],
  "difficulty": "medium",
  "mealType": "breakfast|lunch|dinner|snack",
  "spiceLevel": "mild|medium|hot",
  "courseType": "appetizer|main|dessert|side",
  "customTags": ["tag1", "tag2", "tag3"]
}

User Request: ${prompt}
Style: ${style}
Dietary Restrictions: ${dietaryTags.join(', ') || 'none'}
Servings: ${servings}

Additional requirements:
- mealType: Choose the most appropriate meal time for this dish
- spiceLevel: Rate the heat level (mild, medium, or hot)
- courseType: What course is this (appetizer, main, dessert, or side)
- customTags: Add 2-5 descriptive tags (e.g., "quick", "comfort-food", "family-friendly")
- caption: Make it engaging and appetizing for social media

Return ONLY the JSON object, no other text.`;

  const result = await model.generateContent(fullPrompt);
  const response = await result.response;
  const text = response.text();
  const cleanedText = text.replace(/```json\n?|\n?```/g, '').trim();
  
  return JSON.parse(cleanedText);
}

/**
 * Generate Art Director prompt (copied from app's flux.ts)
 */
function generateArtDirectorPrompt(recipeTitle: string, style: string): string {
  console.log(`[Art Director:Input] Recipe="${recipeTitle}", Style="${style}"`);
  
  // Map styles to aesthetic choices (same as app)
  const styleMap: Record<string, { view: string; background: string; aesthetic: string }> = {
    comfort: {
      view: '45-degree',
      background: 'Rustic wooden table with warm tones and natural grain',
      aesthetic: 'Cozy, inviting, and homestyle. Evokes warmth and nostalgia.',
    },
    fine: {
      view: '45-degree',
      background: 'Elegant marble surface with subtle veining',
      aesthetic: 'Refined, sophisticated, and upscale. Restaurant-quality presentation.',
    },
    street: {
      view: 'top-down',
      background: 'Weathered street vendor cart or newspaper',
      aesthetic: 'Casual, authentic, and vibrant. Street food energy.',
    },
    fusion: {
      view: '45-degree',
      background: 'Modern slate or concrete surface',
      aesthetic: 'Contemporary, artistic, and innovative. Bold flavor combinations.',
    },
    traditional: {
      view: '45-degree',
      background: 'Traditional serving surface appropriate to cuisine',
      aesthetic: 'Authentic, classic, and culturally respectful presentation.',
    },
    italian: {
      view: '45-degree',
      background: 'Rustic wooden table with warm tones and natural grain',
      aesthetic: 'Authentic, classic, and culturally respectful presentation.',
    },
    asian: {
      view: '45-degree',
      background: 'Modern slate or concrete surface',
      aesthetic: 'Contemporary, artistic, and innovative. Bold flavor combinations.',
    },
    mexican: {
      view: '45-degree',
      background: 'Traditional serving surface appropriate to cuisine',
      aesthetic: 'Casual, authentic, and vibrant. Street food energy.',
    },
    healthy: {
      view: '45-degree',
      background: 'Clean, modern surface with natural textures',
      aesthetic: 'Fresh, vibrant, and nutritious. Emphasizes natural beauty.',
    },
    quick: {
      view: '45-degree',
      background: 'Clean, modern surface with natural textures',
      aesthetic: 'Casual, approachable, and practical. Perfect for busy lifestyles.',
    },
    fancy: {
      view: '45-degree',
      background: 'Elegant marble surface with subtle veining',
      aesthetic: 'Refined, sophisticated, and upscale. Restaurant-quality presentation.',
    },
  };

  const styleConfig = styleMap[style] || styleMap.comfort;
  
  const prompt = `Professional food photography: ${recipeTitle}

LAYOUT:
- View: ${styleConfig.view}
- Background: ${styleConfig.background}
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
- Surface: ${styleConfig.background}
- Props: Complementary ingredients, utensils, or serving pieces that tell the dish's story
- Aesthetic: ${styleConfig.aesthetic}
- Action: Natural styling that suggests the dish is ready to be enjoyed

CAMERA:
- Framing: Close to medium shot emphasizing the dish while showing context
- Focus: Main dish in sharp focus with artistic bokeh in background

High-resolution, photorealistic, professional food photography quality, appetizing presentation, Instagram-worthy aesthetic.`;

  console.log('[Art Director:Output] Config generated for', recipeTitle);
  return prompt;
}

/**
 * Generate image using the app's Flux service pattern with Art Director prompts
 */
async function generateImageWithAppPattern(recipeTitle: string, style: string): Promise<{ success: boolean; imageUrl?: string; error?: string }> {
  try {
    // Generate detailed Art Director prompt (same as app)
    const prompt = generateArtDirectorPrompt(recipeTitle, style);

    console.log('\n🎨 Generating image with Flux...');
    
    // Log full prompt and parameters for debugging (same as app)
    console.log('[Flux] Full prompt sent to BFL API:');
    console.log('─'.repeat(80));
    console.log(prompt);
    console.log('─'.repeat(80));
    console.log(`[Flux] Parameters: ${JSON.stringify({
      width: 1024,
      height: 1024,
      prompt_upsampling: false,
      safety_tolerance: 2,
      output_format: 'jpeg',
    }, null, 2)}`);
    console.log('[Flux] Creating image generation request...');
    
    // Create generation request
    const response = await axios.post<FluxResponse>(
      'https://api.bfl.ai/v1/flux-pro-1.1',
      {
        prompt,
        width: 1024,
        height: 1024,
        output_format: 'jpeg',
        prompt_upsampling: false,
        safety_tolerance: 2,
      },
      {
        headers: {
          'accept': 'application/json',
          'x-key': bflApiKey,
          'Content-Type': 'application/json',
        },
      }
    );

    const { id, polling_url } = response.data;
    console.log(`   Request created with ID: ${id}`);

    // Poll for result
    const maxAttempts = 60;
    let attempts = 0;

    while (attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 500));
      attempts++;

      const pollResponse = await axios.get<FluxResult>(polling_url, {
        headers: {
          'accept': 'application/json',
          'x-key': bflApiKey,
        },
      });

      const { status, result, error } = pollResponse.data;

      if (status === 'Ready' && result?.sample) {
        console.log('   ✅ Image generated successfully');
        return { success: true, imageUrl: result.sample };
      } else if (status === 'Error' || status === 'Failed') {
        console.error(`   ❌ Image generation failed: ${error || 'Unknown error'}`);
        return { success: false, error: error || 'Image generation failed' };
      }

      // Continue polling if still processing
    }

    console.error(`   ❌ Image generation timed out after ${maxAttempts} attempts`);
    return { success: false, error: 'Image generation timed out' };

  } catch (error) {
    console.error('   ❌ Error generating image:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
  }
}

/**
 * Save recipe using the app's createRecipe pattern
 */
async function saveRecipeWithAppPattern(recipe: GeneratedRecipe, prompt: string, imageUrl: string | null): Promise<any> {
  // Transform ingredients to match database schema (same as app)
  const transformedIngredients = recipe.ingredients.map(ing => ({
    name: ing.item,
    amount: ing.amount,
    unit: ing.unit || '',
  }));

  // Transform steps to match database schema (same as app)
  const transformedSteps = recipe.steps.map((step, index) => ({
    step: index + 1,
    instruction: step,
  }));

  const recipeData = {
    user_id: botUserId,
    title: recipe.title,
    description: recipe.description,
    caption: recipe.caption,
    prompt: prompt,
    ingredients: transformedIngredients,
    steps: transformedSteps,
    image_url: imageUrl,
    style: recipe.style,
    dietary_tags: recipe.dietaryTags,
    difficulty: recipe.difficulty,
    prep_time: recipe.prepTime,
    cook_time: recipe.cookTime,
    servings: recipe.servings,
    meal_type: recipe.mealType,
    spice_level: recipe.spiceLevel,
    course_type: recipe.courseType,
    custom_tags: recipe.customTags,
    is_public: true,
  };

  // Use the same database insert pattern as the app
  const { data, error } = await supabase
    .from('recipes')
    .insert([recipeData])
    .select()
    .single();

  if (error) {
    console.error('Error creating recipe:', error);
    throw new Error(error.message);
  }

  return data;
}

/**
 * Main function to generate and post a bot recipe using app patterns
 */
async function generateBotRecipe() {
  try {
    console.log('🤖 Starting bot recipe generation...');

    // Generate random recipe parameters
    const prompt = getRandomItem(RECIPE_PROMPTS);
    const style = getRandomItem(RECIPE_STYLES).id;
    const dietaryTags = getRandomDietaryTags();
    const servings = Math.floor(Math.random() * 4) + 2; // 2-5 servings

    console.log('📋 Recipe parameters:');
    console.log(`   Prompt: ${prompt}`);
    console.log(`   Style: ${style}`);
    console.log(`   Dietary tags: ${dietaryTags.length > 0 ? dietaryTags.join(', ') : 'none'}`);
    console.log(`   Servings: ${servings}`);

    // Generate the recipe using app pattern
    console.log('\n🎨 Generating recipe with AI...');
    const recipe = await generateRecipeWithAppPattern(prompt, style, dietaryTags, servings);

    console.log(`✅ Recipe generated: "${recipe.title}"`);

    // Generate image using app pattern
    const imageResult = await generateImageWithAppPattern(recipe.title, style);
    const imageUrl = imageResult.success ? imageResult.imageUrl : null;
    
    if (!imageResult.success) {
      console.warn(`⚠️  Image generation failed: ${imageResult.error}`);
      console.warn('   Continuing with recipe post without image...');
    }

    // Save recipe using app pattern
    console.log('\n💾 Saving recipe to database...');
    const createdRecipe = await saveRecipeWithAppPattern(recipe, prompt, imageUrl);

    console.log('\n✨ Success! Recipe posted to feed');
    console.log(`   Recipe ID: ${createdRecipe.id}`);
    console.log(`   Title: ${createdRecipe.title}`);
    console.log(`   Caption: ${createdRecipe.caption}`);
    console.log(`   Style: ${createdRecipe.style}`);
    console.log(`   Difficulty: ${createdRecipe.difficulty}`);
    console.log(`   Meal Type: ${createdRecipe.meal_type}`);
    console.log(`   Spice Level: ${createdRecipe.spice_level}`);
    console.log(`   Course: ${createdRecipe.course_type}`);
    console.log(`   Custom Tags: ${createdRecipe.custom_tags?.join(', ') || 'none'}`);
    console.log(`   Prep + Cook time: ${(createdRecipe.prep_time || 0) + (createdRecipe.cook_time || 0)} mins`);
    console.log(`   Image: ${createdRecipe.image_url ? '✅ Generated' : '❌ Failed'}`);

    process.exit(0);
  } catch (error) {
    console.error('\n❌ Bot recipe generation failed:', error);
    if (error instanceof Error) {
      console.error(`   Error message: ${error.message}`);
      console.error(`   Stack trace: ${error.stack}`);
    }
    process.exit(1);
  }
}

// Run the script
console.log('🍳 Forked Bot Recipe Generator\n');
generateBotRecipe();
