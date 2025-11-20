// Test script to capture exact Gemini prompt and response
const { GoogleGenerativeAI } = require('@google/generative-ai');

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

User Request: miso soup
Style: healthy
Dietary Restrictions: pescatarian, dairy-free, gluten-free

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
- DESCRIPTION REQUIREMENTS: Write a concise description(maximum 200 characters) that highlights the dish's unique flavors, cooking techniques, texture, appearance, and what makes it special. Make it enticing and informative. Keep it under 200 characters.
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

Return ONLY the JSON object, no other text.`;

async function testGeminiPrompt() {
  console.log('=== FULL GEMINI PROMPT ===');
  console.log(RECIPE_GENERATION_PROMPT);
  console.log('=== END PROMPT ===');

  try {
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });

    const result = await model.generateContent(RECIPE_GENERATION_PROMPT);

    console.log('\n=== GEMINI RAW RESPONSE ===');
    const response = await result.response;
    const text = response.text();
    console.log(text);
    console.log('=== END RESPONSE ===');

    // Try to parse as JSON
    try {
      const parsed = JSON.parse(text.match(/\{[\s\S]*\}/)[0]);
      console.log('\n=== PARSED JSON ===');
      console.log(JSON.stringify(parsed, null, 2));
    } catch (parseError) {
      console.log('\n=== JSON PARSE FAILED ===');
      console.log(parseError.message);
    }

  } catch (error) {
    console.error('Error:', error);
  }
}

testGeminiPrompt();
