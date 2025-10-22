# Bot Deployment Instructions

**Date:** 2025-10-22  
**Status:** Code changes complete, ready for testing and deployment

## ✅ Completed Changes

### 1. Updated Bot Script (`scripts/bot-recipe-generator.ts`)
- ✅ Added new fields to `GeneratedRecipe` interface: `caption`, `mealType`, `spiceLevel`, `courseType`, `customTags`
- ✅ Enhanced Gemini prompt to request all new metadata fields
- ✅ Implemented Flux image generation with polling and error handling
- ✅ Fixed ingredient transformation bug (now properly handles `unit` field)
- ✅ Updated database insert to include all new fields
- ✅ Added `BFL_API_KEY` validation at script start
- ✅ Enhanced console output to show all fields and image status

### 2. Updated GitHub Actions Workflow (`.github/workflows/bot-recipes.yml`)
- ✅ Added `BFL_API_KEY` environment variable
- ✅ Added `SUPABASE_SERVICE_ROLE_KEY` environment variable
- ✅ Workflow still runs hourly (`0 * * * *` cron)

---

## 📋 Next Steps (Manual)

### Step 1: Set Up Local Environment Variables

Add these to your `.env.local` file:

```bash
# Existing vars (verify they're set)
EXPO_PUBLIC_SUPABASE_URL=https://xfredxwoohlabzvopfkw.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
GEMINI_API_KEY=<your-gemini-key>
BOT_USER_ID=<your-bot-user-id>

# NEW vars (required for bot)
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
BFL_API_KEY=<your-flux-api-key>
```

**Where to find these:**
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase Dashboard → Settings → API → service_role key (secret)
- `BFL_API_KEY`: Black Forest Labs account → API Keys

### Step 2: Test Bot Locally

```bash
npm run bot:post
```

**Expected output:**
```
🍳 Forked Bot Recipe Generator

🤖 Starting bot recipe generation...
📋 Recipe parameters:
   Prompt: [random prompt]
   Style: [random style]
   Dietary tags: [tags or none]
   Servings: [2-5]

🎨 Generating recipe with AI...
✅ Recipe generated: "[Recipe Title]"

🎨 Generating image with Flux...
   Request created with ID: [flux-id]
   ✅ Image generated successfully

💾 Saving recipe to database...

✨ Success! Recipe posted to feed
   Recipe ID: [uuid]
   Title: [title]
   Caption: [caption]
   Style: [style]
   Difficulty: [easy/medium/hard]
   Meal Type: [breakfast/lunch/dinner/snack]
   Spice Level: [mild/medium/hot]
   Course: [appetizer/main/dessert/side]
   Custom Tags: [tag1, tag2, tag3]
   Prep + Cook time: [X] mins
   Image: ✅ Generated
```

**Verify in Supabase:**
1. Go to Supabase Dashboard → Table Editor → recipes
2. Find the newly created recipe (sort by `created_at` DESC)
3. Verify ALL fields are populated:
   - `caption` - has text
   - `meal_type` - has value
   - `spice_level` - has value
   - `course_type` - has value
   - `custom_tags` - has array of tags
   - `image_url` - has Flux URL

### Step 3: Configure GitHub Secrets

Go to your GitHub repository → Settings → Secrets and variables → Actions

**Required secrets:**
1. ✅ `GEMINI_API_KEY` (should already exist)
2. ✅ `SUPABASE_URL` (should already exist)
3. ✅ `SUPABASE_ANON_KEY` (should already exist)
4. ✅ `BOT_USER_ID` (should already exist)
5. ⚠️  `SUPABASE_SERVICE_ROLE_KEY` (ADD THIS - same value from .env.local)
6. ⚠️  `BFL_API_KEY` (ADD THIS - same value from .env.local)

**To add a secret:**
1. Click "New repository secret"
2. Name: `SUPABASE_SERVICE_ROLE_KEY`
3. Value: [paste the service role key]
4. Click "Add secret"
5. Repeat for `BFL_API_KEY`

### Step 4: Deploy to GitHub

```bash
git add scripts/bot-recipe-generator.ts .github/workflows/bot-recipes.yml
git commit -m "feat: complete bot with image generation and all metadata fields"
git push origin main
```

### Step 5: Test Workflow Manually

1. Go to GitHub → Actions → "Bot Recipe Generator"
2. Click "Run workflow" → "Run workflow" (green button)
3. Watch the workflow execute in real-time
4. Check for any errors in the logs
5. If successful, verify the recipe appears in your Supabase feed

### Step 6: Monitor Hourly Cron

The bot will now run automatically every hour (top of the hour).

**To monitor:**
1. GitHub → Actions → Check for successful runs every hour
2. Supabase → recipes table → Verify bot is posting hourly
3. Your app → Feed → See bot recipes appearing

---

## 🐛 Troubleshooting

### Image Generation Fails
**Symptom:** `⚠️ Image generation failed: [error]`  
**Solution:** Bot continues and posts recipe without image. Check:
- BFL_API_KEY is valid
- BFL account has sufficient credits
- Network connectivity to api.bfl.ai

### Missing Metadata Fields
**Symptom:** Recipe saves but fields are null  
**Solution:** 
- Check Gemini response includes all fields
- Verify migrations 014 and 015 are applied
- Check bot script is mapping fields correctly

### Service Role Key Error
**Symptom:** `❌ Missing Supabase URL or SUPABASE_SERVICE_ROLE_KEY`  
**Solution:** 
- Verify the secret is set in GitHub Actions
- Check spelling (case-sensitive)
- Ensure the key starts with `eyJ...`

---

## 📊 Success Metrics

After deployment, you should see:
- ✅ Bot posts 1 recipe per hour (24 per day)
- ✅ All recipes have images
- ✅ All metadata fields populated
- ✅ No errors in GitHub Actions logs
- ✅ Recipes appear in production feed

---

## 🔄 Cron Schedule

Current: `0 * * * *` (every hour at :00)

To change frequency, edit `.github/workflows/bot-recipes.yml`:
- Every 3 hours: `0 */3 * * *`
- Every 6 hours: `0 */6 * * *`
- Daily at noon UTC: `0 12 * * *`
- Twice daily: `0 0,12 * * *`

