/**
 * Recipe Generation Prompts
 * Centralized prompts for recipe generation (shared across services and edge functions)
 */

/**
 * Main recipe generation prompt template
 * Used by both main app and bot-recipe-poster function
 */
export const RECIPE_GENERATION_PROMPT = `
You are a professional chef and recipe developer. Generate a complete recipe based on the user's request.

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
- Create a delicious, well-balanced recipe
- Use appropriate cooking techniques for the style
- Include exact measurements and clear instructions
- Make the imagePrompt descriptive for food photography
- Ensure all ingredients are commonly available
- Consider prep and cook times realistically
- Make it accessible for home cooks
- Assign difficulty level: "easy" (simple ingredients, basic techniques), "medium" (moderate complexity), or "hard" (advanced techniques, many steps)
- STYLE FIELD USAGE: The "Style" field ({STYLE}) is ONLY used for generating the imagePrompt. It describes the visual aesthetic of the food photography (e.g., "sketchbook", "watercolor", "cartoon", "polaroid", "professional"). The style should NOT appear anywhere in the recipe text content (title, description, ingredients, or steps). Keep all recipe text focused on the actual dish, its flavors, ingredients, and cooking methods - never mention photography styles, art techniques, or visual aesthetics in the recipe content itself.
- TITLE REQUIREMENTS: Create a specific, descriptive title that includes key ingredients, cooking methods, or distinctive features. Examples: "Herb-Crusted Mediterranean Chicken with Roasted Vegetables" (good) vs "Mediterranean Recipe" (bad). Include what makes the dish unique. IMPORTANT: Do NOT include the image style name (like "Cartoon", "Professional", "Cartoon-Style", "Hand-drawn", "Sketch", etc.) in the title. The style is only for image generation and should not appear in the recipe title.
- DESCRIPTION REQUIREMENTS: Write a concise description (maximum 200 characters) that highlights the dish's unique flavors, cooking techniques, texture, appearance, and what makes it special. Make it enticing and informative. Keep it under 200 characters. CRITICAL: The description must be a complete, grammatically correct sentence or sentences. Do NOT end mid-sentence or leave incomplete phrases. Every sentence must have a subject and predicate. Examples: "A rich and flavorful Louisiana classic" (good) vs "A rich and flavorful Louisiana !" (bad - incomplete). IMPORTANT: Do NOT include any references to photography styles, art techniques, or visual aesthetics (e.g., "hand-drawn", "sketch", "watercolor", "polaroid", "cartoon-style", etc.) in the description. Focus only on the actual dish and its culinary qualities.
- INGREDIENTS AND STEPS: Keep ingredient names and cooking steps focused on the actual food and cooking process. Do NOT include any references to photography styles, art techniques, or visual aesthetics in ingredient names or step instructions.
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

Return ONLY the JSON object, no other text.
`;

/**
 * Bot recipe catalog - Forked Bot (General recipes)
 * Note: Cuisine-specific prompts are now in constants/botConfig.ts
 * This is kept for backward compatibility
 */
export const BOT_RECIPE_PROMPTS = [
  "Create a fusion dinner recipe that serves 4 people. Make it mild spice level and suitable as a main. Dietary considerations: keto, paleo, dairy-free. Make it creative, delicious, and shareable on social media.",
  "Create a comfort food recipe that serves 6 people. Make it easy difficulty and suitable as a main. Dietary considerations: vegetarian, gluten-free. Make it hearty, satisfying, and perfect for a family dinner.",
  "Create a healthy lunch recipe that serves 2 people. Make it medium difficulty and suitable as a main. Dietary considerations: low-carb, high-protein. Make it nutritious, flavorful, and perfect for meal prep.",
  "Create a street snack recipe that serves 3 people. Make it easy difficulty and suitable as an appetizer. Dietary considerations: vegan, nut-free. Make it crispy, flavorful, and perfect for sharing.",
  "Create a fine dinner recipe that serves 4 people. Make it medium difficulty and suitable as a main. Dietary considerations: pescatarian, low-sodium. Make it elegant, sophisticated, and restaurant-quality.",
  "Create a weekend brunch recipe that serves 4 people. Make it easy difficulty and suitable as a main. Dietary considerations: vegetarian, gluten-free. Make it indulgent, satisfying, and perfect for lazy weekend mornings.",
  "Create a quick weeknight meal that serves 4 people. Make it easy difficulty and suitable as a main. Dietary considerations: omnivore, no restrictions. Make it fast, flavorful, and perfect for busy families.",
  "Create a holiday feast recipe that serves 8 people. Make it medium difficulty and suitable as a main. Dietary considerations: omnivore, no restrictions. Make it impressive, celebratory, and perfect for special occasions.",
  "Create a baked goods recipe that serves 8 people. Make it medium difficulty and suitable as a dessert. Dietary considerations: vegetarian, gluten-free. Make it sweet, indulgent, and perfect for sharing.",
  "Create a smoothie bowl recipe that serves 2 people. Make it easy difficulty and suitable as breakfast. Dietary considerations: vegan, superfoods. Make it colorful, nutritious, and Instagram-worthy.",
];

/**
 * Re-export cuisine-specific prompts from botConfig for convenience
 * These are the specialized prompts for each bot niche
 */
export {
  ITALIAN_BOT_PROMPTS,
  ASIAN_BOT_PROMPTS,
  LATIN_BOT_PROMPTS,
  MEDITERRANEAN_BOT_PROMPTS,
  BBQ_BOT_PROMPTS,
  FORKED_BOT_PROMPTS,
  ITALIAN_DIETARY_OPTIONS,
  ASIAN_DIETARY_OPTIONS,
  LATIN_DIETARY_OPTIONS,
  MEDITERRANEAN_DIETARY_OPTIONS,
  BBQ_DIETARY_OPTIONS,
  FORKED_DIETARY_OPTIONS,
} from './botConfig';

