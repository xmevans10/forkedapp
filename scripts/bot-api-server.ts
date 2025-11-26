#!/usr/bin/env ts-node

/**
 * Bot API Server
 * Exposes user services as HTTP endpoints for the bot to call
 * This simulates the exact user flow without React Native dependencies
 */

import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';
import { createClient } from '@supabase/supabase-js';
import { GoogleGenerativeAI } from '@google/generative-ai';

// Load environment variables
const envPaths = [
  path.resolve(__dirname, '../.env.local'),
  path.resolve(__dirname, '../.env'),
  path.resolve(process.cwd(), '.env.local'),
  path.resolve(process.cwd(), '.env'),
  '.env.local',
  '.env'
];

for (const envPath of envPaths) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
    break;
  }
}

// Initialize services
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const geminiApiKey = process.env.GEMINI_API_KEY;
const bflApiKey = process.env.BFL_API_KEY;
const botUserId = process.env.BOT_USER_ID;

if (!supabaseUrl || !supabaseServiceKey || !geminiApiKey || !botUserId) {
  console.error('❌ Missing required environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);
const genAI = new GoogleGenerativeAI(geminiApiKey);

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

// Recipe generation logic (simplified version of user services)
async function generateRecipe(options: any) {
  const { prompt, style, dietaryTags, servings = 4 } = options;
  
  const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
  
  const fullPrompt = `You are a professional chef and recipe developer. Generate a complete recipe based on the user's request.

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
Requested Servings: ${servings}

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
  * Personal snacks/individual items (ice cream sundae, midnight snack, single dessert, personal snack) → 1 serving (IMPORTANT: Use 1 serving for clearly personal snacks or individual items)
  * Romantic/intimate meals (dinner for two, date night) → 2 servings  
  * Small groups (3 people) → 3 servings
  * Family meals (standard dinner, lunch) → 4 servings
  * Medium groups (5 people) → 5 servings
  * Large gatherings (turkey roast, holiday feast, party food) → 6-8 servings
  * Appetizers/small plates → 4-6 servings
  * Serving sizes can be any reasonable number from 1-8 (odd numbers like 1, 3, 5, 7 are perfectly valid)
  * Consider the dish type, meal context, and typical portion expectations

Return ONLY the JSON object, no other text.`;

  const result = await model.generateContent(fullPrompt);
  const response = await result.response;
  const text = response.text();
  
  // Parse JSON response
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('No JSON found in response');
  }
  
  return JSON.parse(jsonMatch[0]);
}

async function generateRecipeImage(recipeTitle: string, style: string) {
  if (!bflApiKey) {
    return null;
  }

  const styleDescriptor = style ? `, style: ${style}` : '';
  const imagePrompt = `Food photography: ${recipeTitle}${styleDescriptor}, professional food styling, appetizing, high quality`;
  
  try {
    const response = await fetch('https://api.blackforestlabs.ai/v1/flux-pro-1.1', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${bflApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt: imagePrompt,
        width: 1024,
        height: 1024,
        output_format: 'jpeg',
        prompt_upsampling: true,
        safety_tolerance: 2,
      }),
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    return data.output?.[0] || null;
  } catch (error) {
    console.error('Image generation failed:', getErrorMessage(error));
    return null;
  }
}

async function createRecipe(recipeData: any) {
  const { data, error } = await supabase
    .from('recipes')
    .insert(recipeData)
    .select()
    .single();
  
  if (error) {
    throw new Error(`Database error: ${error.message}`);
  }
  
  return data;
}

// Simple HTTP server
import { createServer } from 'http';

const server = createServer(async (req, res) => {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  
  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  if (req.method === 'POST' && req.url === '/generate-recipe') {
    try {
      let body = '';
      req.on('data', chunk => {
        body += chunk.toString();
      });
      
      req.on('end', async () => {
        try {
          const options = JSON.parse(body);
          
          // Generate recipe
          const recipe = await generateRecipe(options);
          
          // Generate image
          const imageUrl = await generateRecipeImage(recipe.title, recipe.style);
          
          // Save to database
          const recipeData = {
            user_id: botUserId,
            title: recipe.title?.slice(0, 200) || 'Bot Recipe',
            description: recipe.description?.slice(0, 200) || null,
            caption: recipe.caption?.slice(0, 200) || null,
            prompt: options.prompt?.slice(0, 500) || null,
            image_url: imageUrl || null,
            ingredients: recipe.ingredients || [],
            steps: recipe.steps || [],
            style: recipe.style || options.style,
            dietary_tags: recipe.dietaryTags || options.dietaryTags,
            prep_time: recipe.prepTime || null,
            cook_time: recipe.cookTime || null,
            servings: recipe.servings || options.servings || 4,
            is_public: true,
          };

          const savedRecipe = await createRecipe(recipeData);
          
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: true,
            recipe_id: savedRecipe.id,
            title: savedRecipe.title,
            image_url: imageUrl
          }));
        } catch (error) {
          const errorMessage = getErrorMessage(error);
          console.error('Recipe generation failed:', errorMessage);
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: errorMessage }));
        }
      });
    } catch (error) {
      const errorMessage = getErrorMessage(error);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: errorMessage }));
    }
  } else {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, error: 'Not found' }));
  }
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`🤖 Bot API Server running on port ${PORT}`);
  console.log(`📡 Endpoint: http://localhost:${PORT}/generate-recipe`);
});
