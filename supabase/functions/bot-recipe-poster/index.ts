/**
 * Supabase Edge Function: Bot Recipe Poster
 * Generates and posts random recipes using the Forked Bot account
 * 
 * Deploy: supabase functions deploy bot-recipe-poster
 * Invoke: supabase functions invoke bot-recipe-poster
 * Schedule: Configure in Supabase Dashboard > Edge Functions > bot-recipe-poster > Schedule
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.75.0';
import { GoogleGenerativeAI } from 'https://esm.sh/@google/generative-ai@0.24.1';

// Recipe generation prompts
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

const RECIPE_GENERATION_PROMPT = `
You are a professional chef and recipe developer. Generate a complete recipe based on the user's request.

IMPORTANT: Return ONLY valid JSON in this exact format:
{
  "title": "Recipe Title",
  "description": "Brief description of the dish",
  "ingredients": [
    {"amount": "1 cup", "item": "ingredient name"},
    {"amount": "2 tbsp", "item": "another ingredient"}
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
Servings: {SERVINGS}

Guidelines:
- Create a delicious, well-balanced recipe
- Use appropriate cooking techniques for the style
- Include exact measurements and clear instructions
- Make the imagePrompt descriptive for food photography
- Ensure all ingredients are commonly available
- Consider prep and cook times realistically
- Make it accessible for home cooks
- Assign difficulty level: "easy", "medium", or "hard"

Return ONLY the JSON object, no other text.
`;

function getRandomItem<T>(array: T[]): T {
  return array[Math.floor(Math.random() * array.length)];
}

function getRandomDietaryTags(): string[] {
  const numTags = Math.floor(Math.random() * 3);
  const availableTags = [...DIETARY_TAGS];
  const selectedTags: string[] = [];

  for (let i = 0; i < numTags; i++) {
    if (availableTags.length === 0) break;
    const tag = getRandomItem(availableTags);
    selectedTags.push(tag.id);
    const index = availableTags.indexOf(tag);
    availableTags.splice(index, 1);
  }

  return selectedTags;
}

serve(async (req) => {
  try {
    console.log('🤖 Starting bot recipe generation...');

    // Get environment variables
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY')!;
    const botUserId = Deno.env.get('BOT_USER_ID')!;

    if (!botUserId || botUserId.includes('paste-uuid')) {
      throw new Error('BOT_USER_ID not configured');
    }

    if (!supabaseServiceRoleKey) {
      throw new Error('SUPABASE_SERVICE_ROLE_KEY is required for bot postings');
    }

    // Initialize clients
    const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);
    const genAI = new GoogleGenerativeAI(geminiApiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });

    // Generate random recipe parameters
    const prompt = getRandomItem(RECIPE_PROMPTS);
    const style = getRandomItem(RECIPE_STYLES).id;
    const dietaryTags = getRandomDietaryTags();
    const servings = Math.floor(Math.random() * 4) + 2;

    console.log('📋 Recipe parameters:', { prompt, style, dietaryTags, servings });

    // Build prompt
    const fullPrompt = RECIPE_GENERATION_PROMPT
      .replace('{USER_PROMPT}', prompt)
      .replace('{STYLE}', style)
      .replace('{DIETARY_TAGS}', dietaryTags.join(', ') || 'none')
      .replace('{SERVINGS}', servings.toString());

    // Generate recipe
    console.log('🎨 Generating recipe with Gemini...');
    const result = await model.generateContent(fullPrompt);
    const response = await result.response;
    const text = response.text();

    // Parse JSON
    const cleanedText = text.replace(/```json\n?|\n?```/g, '').trim();
    const recipe = JSON.parse(cleanedText);

    console.log(`✅ Recipe generated: "${recipe.title}"`);

    // Create recipe in database
    const recipeData = {
      user_id: botUserId,
      title: recipe.title,
      description: recipe.description,
      prompt: prompt,
      ingredients: recipe.ingredients,
      steps: recipe.steps,
      image_url: null,
      style: recipe.style,
      dietary_tags: recipe.dietaryTags,
      difficulty: recipe.difficulty,
      prep_time: recipe.prepTime,
      cook_time: recipe.cookTime,
      servings: recipe.servings,
      is_public: true,
    };

    console.log('💾 Saving recipe to database...');
    const { data: createdRecipe, error } = await supabase
      .from('recipes')
      .insert([recipeData])
      .select()
      .single();

    if (error) {
      throw new Error(`Database error: ${error.message}`);
    }

    console.log('✨ Success! Recipe posted to feed');

    return new Response(
      JSON.stringify({
        success: true,
        recipe: {
          id: createdRecipe.id,
          title: createdRecipe.title,
          style: createdRecipe.style,
          difficulty: createdRecipe.difficulty,
        },
      }),
      {
        headers: { 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error) {
    console.error('❌ Bot recipe generation failed:', error);
    
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }),
      {
        headers: { 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});
