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
- TITLE REQUIREMENTS: Create a specific, descriptive title that includes key ingredients, cooking methods, or distinctive features. Examples: "Herb-Crusted Mediterranean Chicken with Roasted Vegetables" (good) vs "Mediterranean Recipe" (bad). Include what makes the dish unique.
- DESCRIPTION REQUIREMENTS: Write a detailed 2-3 sentence description that highlights the dish's unique flavors, cooking techniques, texture, appearance, and what makes it special. Make it enticing and informative. Cover key flavor profiles, cooking methods used, and what makes the dish memorable or distinctive.
- INTELLIGENT SERVING SIZE: Determine appropriate servings based on the recipe type and context:
  * Individual items (ice cream sundae, midnight snack, single dessert) → 1 serving
  * Romantic/intimate meals (dinner for two, date night) → 2 servings  
  * Family meals (standard dinner, lunch) → 4 servings
  * Large gatherings (turkey roast, holiday feast, party food) → 6-8 servings
  * Appetizers/small plates → 4-6 servings
  * Consider the dish type, meal context, and typical portion expectations

Return ONLY the JSON object, no other text.
`;

/**
 * Bot recipe catalog
 * Diverse prompt variety for bot recipe generation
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
  "Create a date night recipe that serves 2 people. Make it medium difficulty and suitable as a main. Dietary considerations: romantic, impressive. Make it elegant, delicious, and perfect for special evenings.",
];

/**
 * Dietary options for bot recipe generation
 * Paired with prompts for diverse dietary considerations
 */
export const BOT_DIETARY_OPTIONS = [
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
  ['pasta-dish', 'creamy'],
];

