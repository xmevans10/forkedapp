# Detailed Analysis: Duplicate Recipe Title Generation
**Log IDs:** 01e5b8a3-37a9-4ccb-9c06-e4416ef2de62, 989e7273-bf2b-45e9-aa19-5b60fd2f75a0, 7b97a6ad-9f53-4c07-9fd9-54f778f10310, 21f400c8-d251-4e5f-88b3-ade68c1d9bc8, 36c1a1dd-857f-47a8-8b6a-ea9099f4b077, 53c52ab4-d94f-4aec-9ec9-2a7016cefee4

---

## Database Schema Notes

**bot_generation_log table columns:**
- `id` (uuid)
- `generated_at` (timestamptz)
- `recipe_title` (text)
- `prompt` (text) - **This is the USER prompt, not the full Gemini prompt**
- `style` (text)
- `dietary_tags` (text[])
- `recipe_id` (uuid) - **NULL for failed generations**
- `user_id` (uuid)

**Note:** The table does NOT store:
- Full Gemini prompt text
- Raw Gemini response
- Debug information
- Error details

The full prompt is constructed dynamically in the Edge Function by replacing placeholders in `RECIPE_GENERATION_PROMPT`.

---

## Log Entry Details

### 1. Log ID: 01e5b8a3-37a9-4ccb-9c06-e4416ef2de62
**Bot:** Carlos Mendez (c3d4e5f6-a7b8-9012-cdef-345678901234)  
**Timestamp:** 2025-11-20 02:51:47 UTC  
**Status:** ✅ Recipe created successfully

**Stored Data:**
- User Prompt: `"guacamole and chips"`
- Style: `"Mediterranean"`
- Dietary Tags: `["pescatarian", "gluten-free"]`
- Recipe ID: `a79f1cb5-8d31-46ba-8ed4-8ba25d37413c`
- Recipe Title: `"Lemon-Herb Roasted Salmon with Asparagus and Quinoa"`

**Reconstructed Full Gemini Prompt:**
```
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

User Request: guacamole and chips
Style: Mediterranean
Dietary Restrictions: pescatarian, gluten-free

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

Return ONLY the JSON object, no other text.
```

**Gemini Response (from recipes table):**
```json
{
  "title": "Lemon-Herb Roasted Salmon with Asparagus and Quinoa",
  "description": "Flaky salmon fillets roasted with bright lemon and fresh herbs, served alongside tender asparagus and fluffy quinoa. A healthy and flavorful meal.",
  "ingredients": [
    {"name": "Salmon fillets (6-8 oz each)", "unit": "fillets", "amount": "4"},
    {"name": "Asparagus", "unit": "bunch", "amount": "1"},
    {"name": "Quinoa", "unit": "cup", "amount": "1"},
    {"name": "Water or vegetable broth", "unit": "cups", "amount": "2"},
    {"name": "Lemon", "unit": "each", "amount": "1"},
    {"name": "Fresh parsley, chopped", "unit": "tablespoons", "amount": "2"},
    {"name": "Fresh dill, chopped", "unit": "tablespoons", "amount": "2"},
    {"name": "Olive oil", "unit": "tablespoons", "amount": "3"},
    {"name": "Garlic, minced", "unit": "cloves", "amount": "2"},
    {"name": "Salt", "unit": "", "amount": "to taste"},
    {"name": "Black pepper", "unit": "", "amount": "to taste"}
  ],
  "steps": [
    {"step": 1, "instruction": "Preheat oven to 400°F (200°C). Rinse and trim asparagus. Toss with 1 tbsp olive oil, salt, and pepper. Spread on a baking sheet."},
    {"step": 2, "instruction": "Cook quinoa according to package directions using water or broth. Fluff with a fork when done."},
    {"step": 3, "instruction": "In a small bowl, mix together the zest and juice of the lemon, remaining olive oil, minced garlic, parsley, dill, salt, and pepper."},
    {"step": 4, "instruction": "Place salmon fillets on a separate baking sheet lined with parchment paper. Brush the lemon-herb mixture over the salmon."},
    {"step": 5, "instruction": "Roast asparagus for 10 minutes. Add the salmon to the oven and roast for another 12-15 minutes, or until salmon is cooked through and flakes easily with a fork."},
    {"step": 6, "instruction": "Serve salmon with roasted asparagus and cooked quinoa. Garnish with extra herbs and a lemon wedge, if desired."}
  ],
  "style": "Mediterranean",
  "dietaryTags": ["pescatarian", "gluten-free"]
}
```

**Analysis:**
- ❌ **NICHE VIOLATION:** User prompt was "guacamole and chips" (Latin American), but generated generic Mediterranean salmon dish
- ❌ **PROMPT IGNORED:** The LLM completely ignored the user request for guacamole and chips
- ✅ Recipe was successfully created and stored

---

### 2. Log ID: 989e7273-bf2b-45e9-aa19-5b60fd2f75a0
**Bot:** Sofia Chen (b2c3d4e5-f6a7-8901-bcde-f23456789012)  
**Timestamp:** 2025-11-20 02:41:30 UTC  
**Status:** ✅ Recipe created successfully

**Stored Data:**
- User Prompt: `"miso soup"`
- Style: `"healthy"`
- Dietary Tags: `["pescatarian", "dairy-free", "gluten-free"]`
- Recipe ID: `06fba3a3-c4d0-4253-a62a-0e20370405d1`
- Recipe Title: `"Lemon-Herb Roasted Salmon with Asparagus and Quinoa"`

**Reconstructed Full Gemini Prompt:**
```
You are a professional chef and recipe developer. Generate a complete recipe based on the user's request.

[... same template as above ...]

User Request: miso soup
Style: healthy
Dietary Restrictions: pescatarian, dairy-free, gluten-free

[... rest of guidelines ...]
```

**Gemini Response (from recipes table):**
```json
{
  "title": "Lemon-Herb Roasted Salmon with Asparagus and Quinoa",
  "description": "Flaky salmon fillets roasted with bright lemon and herbs, served with fluffy quinoa and tender asparagus. A healthy, flavorful, and easy-to-make dish.",
  "ingredients": [
    {"name": "Salmon fillets", "unit": "6-ounce", "amount": "4"},
    {"name": "Asparagus", "unit": "pound", "amount": "1"},
    {"name": "Quinoa", "unit": "cup", "amount": "1"},
    {"name": "Chicken broth", "unit": "cups", "amount": "2"},
    {"name": "Lemon", "unit": "each", "amount": "1"},
    {"name": "Fresh parsley, chopped", "unit": "tablespoons", "amount": "2"},
    {"name": "Fresh dill, chopped", "unit": "tablespoons", "amount": "2"},
    {"name": "Olive oil", "unit": "tablespoons", "amount": "3"},
    {"name": "Garlic", "unit": "cloves", "amount": "2"},
    {"name": "Salt", "unit": "", "amount": "to taste"},
    {"name": "Black pepper", "unit": "", "amount": "to taste"}
  ],
  "steps": [
    {"step": 1, "instruction": "Preheat the oven to 400°F (200°C)."},
    {"step": 2, "instruction": "Rinse the quinoa and cook it in chicken broth according to package directions. Fluff with a fork when done."},
    {"step": 3, "instruction": "Trim the asparagus and toss with 1 tablespoon olive oil, salt, and pepper. Spread on a baking sheet."},
    {"step": 4, "instruction": "In a small bowl, mix together the zest and juice of the lemon, chopped parsley, chopped dill, minced garlic, and the remaining 2 tablespoons of olive oil. Season with salt and pepper."},
    {"step": 5, "instruction": "Place the salmon fillets on a separate baking sheet. Drizzle the lemon-herb mixture over the salmon."},
    {"step": 6, "instruction": "Roast the asparagus and salmon for 12-15 minutes, or until the salmon is cooked through and the asparagus is tender-crisp."},
    {"step": 7, "instruction": "Serve the salmon and asparagus over a bed of quinoa."}
  ],
  "style": "healthy",
  "dietaryTags": ["pescatarian", "dairy-free", "gluten-free"]
}
```

**Analysis:**
- ❌ **NICHE VIOLATION:** User prompt was "miso soup" (Japanese/Asian), but generated generic healthy salmon dish
- ❌ **PROMPT IGNORED:** The LLM completely ignored the user request for miso soup
- ❌ **DIETARY TAG VIOLATION:** Recipe uses "Chicken broth" but dietary tags include "pescatarian" (should be vegetarian/vegan broth)
- ✅ Recipe was successfully created and stored

---

### 3. Log ID: 7b97a6ad-9f53-4c07-9fd9-54f778f10310
**Bot:** Marco Rossi (a1b2c3d4-e5f6-7890-abcd-ef1234567890)  
**Timestamp:** 2025-11-20 02:15:33 UTC  
**Status:** ✅ Recipe created successfully

**Stored Data:**
- User Prompt: `"veal saltimbocca"`
- Style: `"Mediterranean"`
- Dietary Tags: `["pescatarian", "gluten-free", "dairy-free"]`
- Recipe ID: `032e5695-51bd-403f-8585-a25f19dcf907`
- Recipe Title: `"Lemon-Herb Roasted Salmon with Asparagus and Quinoa"`

**Reconstructed Full Gemini Prompt:**
```
[... same template ...]

User Request: veal saltimbocca
Style: Mediterranean
Dietary Restrictions: pescatarian, gluten-free, dairy-free

[... rest of guidelines ...]
```

**Gemini Response (from recipes table):**
```json
{
  "title": "Lemon-Herb Roasted Salmon with Asparagus and Quinoa",
  "description": "Flaky salmon fillets roasted with bright lemon and herbs, served alongside tender asparagus and fluffy quinoa. A healthy, flavorful, and easy weeknight meal.",
  "ingredients": [
    {"name": "Salmon fillets (6-8 oz each)", "unit": "fillets", "amount": "4"},
    {"name": "Asparagus", "unit": "bunch", "amount": "1"},
    {"name": "Quinoa", "unit": "cup", "amount": "1"},
    {"name": "Water or vegetable broth", "unit": "cups", "amount": "2"},
    {"name": "Lemon", "unit": "each", "amount": "1"},
    {"name": "Fresh parsley, chopped", "unit": "tablespoons", "amount": "2"},
    {"name": "Fresh dill, chopped", "unit": "tablespoons", "amount": "2"},
    {"name": "Olive oil", "unit": "tablespoons", "amount": "3"},
    {"name": "Garlic, minced", "unit": "cloves", "amount": "2"},
    {"name": "Salt", "unit": "", "amount": "to taste"},
    {"name": "Black pepper", "unit": "", "amount": "to taste"}
  ],
  "steps": [
    {"step": 1, "instruction": "Preheat oven to 400°F (200°C). Rinse and trim the asparagus."},
    {"step": 2, "instruction": "Cook quinoa according to package directions, using water or vegetable broth. Fluff with a fork and set aside."},
    {"step": 3, "instruction": "In a small bowl, whisk together 2 tablespoons olive oil, minced garlic, the zest and juice of half the lemon, parsley, dill, salt, and pepper."},
    {"step": 4, "instruction": "Place asparagus on a baking sheet. Drizzle with 1 tablespoon olive oil, salt, and pepper. Toss to coat."},
    {"step": 5, "instruction": "Place salmon fillets on the baking sheet with the asparagus. Drizzle the herb-lemon mixture over the salmon."},
    {"step": 6, "instruction": "Roast for 12-15 minutes, or until the salmon is cooked through and flakes easily with a fork, and the asparagus is tender-crisp."},
    {"step": 7, "instruction": "Serve the salmon and asparagus over a bed of quinoa. Garnish with lemon slices."}
  ],
  "style": "Mediterranean",
  "dietaryTags": ["pescatarian", "gluten-free", "dairy-free"]
}
```

**Analysis:**
- ❌ **NICHE VIOLATION:** User prompt was "veal saltimbocca" (Italian), but generated generic Mediterranean salmon dish
- ❌ **PROMPT IGNORED:** The LLM completely ignored the user request for veal saltimbocca
- ❌ **DIETARY TAG CONFLICT:** User prompt was for veal (meat), but dietary tags include "pescatarian" (fish/seafood only)
- ✅ Recipe was successfully created and stored

---

### 4. Log ID: 21f400c8-d251-4e5f-88b3-ade68c1d9bc8
**Bot:** Forked Bot (facbfa0d-60b0-43c2-8fb2-28d8192f5670)  
**Timestamp:** 2025-11-20 01:15:42 UTC  
**Status:** ✅ Recipe created successfully

**Stored Data:**
- User Prompt: `"grilled seafood platter"`
- Style: `"healthy"`
- Dietary Tags: `["gluten-free", "dairy-free"]`
- Recipe ID: `e13d464e-0321-4cf5-bbf1-262af9f497f2`
- Recipe Title: `"Lemon-Herb Roasted Salmon with Asparagus and Quinoa"`

**Reconstructed Full Gemini Prompt:**
```
[... same template ...]

User Request: grilled seafood platter
Style: healthy
Dietary Restrictions: gluten-free, dairy-free

[... rest of guidelines ...]
```

**Gemini Response (from recipes table):**
```json
{
  "title": "Lemon-Herb Roasted Salmon with Asparagus and Quinoa",
  "description": "Flaky salmon roasted to perfection with bright lemon and herbs, served alongside tender asparagus and fluffy quinoa. A healthy and flavorful meal.",
  "ingredients": [
    {"name": "Salmon fillets (6-8 oz each)", "unit": "fillets", "amount": "4"},
    {"name": "Asparagus, trimmed", "unit": "pound", "amount": "1"},
    {"name": "Quinoa, rinsed", "unit": "cup", "amount": "1"},
    {"name": "Water or vegetable broth", "unit": "cups", "amount": "2"},
    {"name": "Lemon, zested and juiced", "unit": "lemon", "amount": "1"},
    {"name": "Fresh parsley, chopped", "unit": "tablespoons", "amount": "2"},
    {"name": "Fresh dill, chopped", "unit": "tablespoons", "amount": "2"},
    {"name": "Garlic, minced", "unit": "cloves", "amount": "2"},
    {"name": "Olive oil", "unit": "tablespoons", "amount": "3"},
    {"name": "Salt", "unit": "", "amount": "to taste"},
    {"name": "Black pepper", "unit": "", "amount": "to taste"}
  ],
  "steps": [
    {"step": 1, "instruction": "Preheat oven to 400°F (200°C)."},
    {"step": 2, "instruction": "Prepare the quinoa: In a saucepan, combine quinoa and water or broth. Bring to a boil, then reduce heat and simmer, covered, for 15 minutes, or until the liquid is absorbed and quinoa is tender. Fluff with a fork."},
    {"step": 3, "instruction": "Prepare the asparagus: Toss asparagus with 1 tablespoon olive oil, salt, and pepper on a baking sheet."},
    {"step": 4, "instruction": "Prepare the salmon: In a small bowl, whisk together lemon zest, lemon juice, parsley, dill, minced garlic, and 2 tablespoons olive oil. Season with salt and pepper."},
    {"step": 5, "instruction": "Place salmon fillets on a separate baking sheet or in a baking dish. Drizzle with the lemon-herb mixture."},
    {"step": 6, "instruction": "Roast the asparagus and salmon: Place the baking sheets with asparagus and salmon in the preheated oven. Roast for 12-15 minutes, or until the salmon is cooked through and the asparagus is tender-crisp."},
    {"step": 7, "instruction": "Serve: Divide the cooked quinoa among plates. Top with roasted asparagus and salmon. Garnish with extra herbs if desired."}
  ],
  "style": "healthy",
  "dietaryTags": ["gluten-free", "dairy-free"]
}
```

**Analysis:**
- ⚠️ **PARTIAL MATCH:** User prompt was "grilled seafood platter" - generated salmon (seafood) but not a "platter" (single dish instead of multiple items)
- ⚠️ **COOKING METHOD MISMATCH:** Prompt requested "grilled" but recipe uses "roasted" (oven method)
- ✅ Recipe was successfully created and stored

---

### 5. Log ID: 36c1a1dd-857f-47a8-8b6a-ea9099f4b077
**Bot:** Carlos Mendez (c3d4e5f6-a7b8-9012-cdef-345678901234)  
**Timestamp:** 2025-11-19 17:32:30 UTC  
**Status:** ❌ **RECIPE CREATION FAILED** (recipe_id is NULL)

**Stored Data:**
- User Prompt: `"gallo pinto"`
- Style: `"healthy"`
- Dietary Tags: `["pescatarian", "gluten-free"]`
- Recipe ID: `NULL` ⚠️
- Recipe Title: `"Lemon-Herb Roasted Salmon with Asparagus and Quinoa"`

**Reconstructed Full Gemini Prompt:**
```
[... same template ...]

User Request: gallo pinto
Style: healthy
Dietary Restrictions: pescatarian, gluten-free

[... rest of guidelines ...]
```

**Gemini Response:** ❌ **NOT AVAILABLE** - Recipe creation failed, so no response was stored

**Analysis:**
- ❌ **RECIPE CREATION FAILED:** No recipe_id means the recipe insert failed
- ❌ **NICHE VIOLATION:** User prompt was "gallo pinto" (Costa Rican rice and beans), but title suggests generic salmon dish
- ⚠️ **POSSIBLE FAILURE REASONS:**
  - Duplicate title detection (title already existed)
  - Validation error
  - Database constraint violation
  - Edge Function error

---

### 6. Log ID: 53c52ab4-d94f-4aec-9ec9-2a7016cefee4
**Bot:** Sofia Chen (b2c3d4e5-f6a7-8901-bcde-f23456789012)  
**Timestamp:** 2025-11-19 17:32:12 UTC  
**Status:** ❌ **RECIPE CREATION FAILED** (recipe_id is NULL)

**Stored Data:**
- User Prompt: `"teriyaki salmon"`
- Style: `"healthy"`
- Dietary Tags: `["pescatarian", "gluten-free", "dairy-free"]`
- Recipe ID: `NULL` ⚠️
- Recipe Title: `"Lemon-Herb Roasted Salmon with Asparagus and Quinoa"`

**Reconstructed Full Gemini Prompt:**
```
[... same template ...]

User Request: teriyaki salmon
Style: healthy
Dietary Restrictions: pescatarian, gluten-free, dairy-free

[... rest of guidelines ...]
```

**Gemini Response:** ❌ **NOT AVAILABLE** - Recipe creation failed, so no response was stored

**Analysis:**
- ❌ **RECIPE CREATION FAILED:** No recipe_id means the recipe insert failed
- ⚠️ **PARTIAL MATCH:** User prompt was "teriyaki salmon" - title includes salmon but not teriyaki style
- ⚠️ **POSSIBLE FAILURE REASONS:**
  - Duplicate title detection (title already existed - this was the first duplicate!)
  - Validation error
  - Database constraint violation
  - Edge Function error

---

## Critical Findings

### 1. LLM Prompt Ignoring
The Gemini model is **completely ignoring** the user prompt in 5 out of 6 cases:
- "guacamole and chips" → Generic salmon dish
- "miso soup" → Generic salmon dish
- "veal saltimbocca" → Generic salmon dish
- "gallo pinto" → Generic salmon dish (failed)
- "teriyaki salmon" → Generic salmon dish (failed)
- "grilled seafood platter" → Generic salmon dish (partial match)

### 2. Title Collapse
All 6 generations produced the **exact same title** despite:
- Different user prompts
- Different bots
- Different dietary tags
- Different styles (in some cases)

### 3. Recipe Creation Failures
2 out of 6 recipes failed to create (recipe_id = NULL):
- Log 36c1a1dd (gallo pinto) - Failed
- Log 53c52ab4 (teriyaki salmon) - Failed

**Hypothesis:** These may have failed due to duplicate title detection, as they were generated 18 minutes apart and both produced the same title.

### 4. Dietary Tag Conflicts
- Log 7b97a6ad: "veal saltimbocca" (meat) with "pescatarian" dietary tag
- Log 989e7273: Uses "chicken broth" but tagged as "pescatarian"

### 5. Niche Violations
- Sofia Chen (Asian): Generated non-Asian dishes from Asian prompts
- Marco Rossi (Italian): Generated non-Italian dish from Italian prompt
- Carlos Mendez (Latin): Generated non-Latin dishes from Latin prompts

---

## Root Cause Analysis

### Primary Issue: LLM Defaulting to "Safe" Recipe
The Gemini model appears to be defaulting to a "safe" recipe pattern (Lemon-Herb Roasted Salmon with Asparagus and Quinoa) when:
1. The user prompt is unclear or ambiguous
2. The prompt doesn't match common recipe patterns
3. The model encounters dietary restrictions that conflict with the prompt

### Secondary Issue: Prompt Template Weakness
The current prompt template:
- Doesn't emphasize following the user request strongly enough
- Doesn't enforce cuisine/niche constraints
- Allows the model to "interpret" prompts too loosely

### Tertiary Issue: No Title Uniqueness Check
The system checks for duplicate titles in the last 100 recipes, but:
- Doesn't check bot_generation_log for recent titles
- Doesn't prevent the same title from being generated multiple times
- The duplicate check happens AFTER generation, not before

---

## Recommendations

1. **Strengthen Prompt Template:**
   - Add explicit instruction: "You MUST create a recipe that matches the User Request. Do not substitute or change the dish type."
   - Add niche constraints: "If the user is a specialized bot (Italian, Asian, Latin), the recipe MUST reflect that cuisine."

2. **Pre-Generation Title Check:**
   - Check bot_generation_log for duplicate titles in the last 7 days
   - If duplicate found, regenerate with modified prompt

3. **Post-Generation Validation:**
   - Validate that recipe title matches user prompt intent
   - Validate that recipe matches bot niche
   - Reject recipes that fail validation

4. **Error Logging:**
   - Add full_prompt and raw_response fields to bot_generation_log
   - Log generation errors to a separate table
   - Track why recipes fail to create

---

**End of Detailed Analysis**

