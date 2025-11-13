# Recipe Generation System Fix - January 11, 2025

## Executive Summary

Fixed critical failures in the recipe generation system that were causing 500 errors and incorrect image generation. The root causes were missing database functions, insufficient error logging, and incorrect image prompt handling.

---

## Issues Fixed

### 1. Missing `check_and_consume_usage` RPC Function ✅

**Problem:**
- Edge Function `ai-generate-text` was returning 500 errors with `PGRST202` error code
- Error message: "Could not find the function public.check_and_consume_usage(p_cost, p_feature, p_user_id) in the schema cache"
- The function was defined in migration `021_create_billing_functions.sql` but had a syntax error preventing it from being created

**Solution:**
- Created the missing `check_and_consume_usage` RPC function via MCP Supabase
- Function properly handles quota checking and consumption atomically
- Supports tier-based limits (free: 10 recipes/3 images, plus: 100/30, pro: unlimited)
- Auto-creates default free tier entitlements if missing
- Granted execute permissions to `anon` and `authenticated` roles

**Result:**
- Edge Functions now successfully check and consume quota
- No more 500 errors from missing database functions
- Quota enforcement is now server-authoritative

### 2. Enhanced Edge Function Logging ✅

**Problem:**
- Generic 500 errors with no context made debugging impossible
- Couldn't identify where in the edge function execution failures occurred
- Rate limiting errors were being treated as failures instead of expected behavior

**Solution:**
- Added comprehensive logging at every step in `ai-generate-text` Edge Function:
  - Request reception (method, URL, auth headers)
  - Authentication validation
  - Rate limiting checks (with graceful handling of PGRST116 "no rows" errors)
  - Quota checking and consumption
  - Gemini API calls (request details, response status, error parsing)
  - Exception handling (full error objects with stack traces)
- Enhanced client-side logging in `services/gemini.ts`:
  - Function invocation details
  - Response analysis (data/error structure)
  - Text extraction success/failure

**Result:**
- Can now identify exact failure points from Supabase logs
- Rate limiting errors properly handled (allow request if can't check)
- Detailed error context preserved for debugging

### 3. Image Prompt Mismatch Fix ✅

**Problem:**
- Images were generated from recipe title only, ignoring Gemini's `imagePrompt` field
- This caused mismatched images (e.g., spaghetti for French toast recipe)
- The code was using `generateFluxRecipeImage()` which generates a prompt from title, bypassing Gemini's specific image description

**Solution:**
- Updated `generateRecipeImageWithFlux()` to prioritize Gemini-generated `imagePrompt`:
  - If `recipe.imagePrompt` exists and is valid, use it directly with `generateFluxImage()` (matches old direct API behavior)
  - Otherwise, fall back to generating prompt from title using style-based prompts
- Added logging to show which path is used and preview of prompt

**Result:**
- Images now match recipe content (e.g., French toast recipe generates French toast image)
- Uses Gemini's detailed image descriptions for better accuracy
- Maintains backward compatibility with fallback to title-based prompts

---

## Technical Details

### Files Modified

1. **`supabase/functions/ai-generate-text/index.ts`**
   - Added detailed logging at every execution step
   - Improved error handling with full context
   - Fixed rate limiting to handle "no rows" errors gracefully

2. **`services/gemini.ts`**
   - Enhanced logging for edge function calls
   - Better error context extraction

3. **`services/recipeGeneration.ts`**
   - Updated `generateRecipeImageWithFlux()` to use Gemini `imagePrompt` directly
   - Added fallback logic for missing image prompts
   - Enhanced logging for image generation path selection

### Database Changes

- Created `check_and_consume_usage()` RPC function with proper signature:
  ```sql
  CREATE OR REPLACE FUNCTION public.check_and_consume_usage(
    p_user_id UUID,
    p_feature TEXT,
    p_cost INT DEFAULT 1
  )
  RETURNS BOOLEAN
  ```

### Testing

- Verified function creation via MCP Supabase
- Tested function execution with real user ID
- Confirmed quota consumption working correctly
- Validated image generation using Gemini prompts

---

## Impact

### Before
- ❌ Recipe generation failing with 500 errors
- ❌ No visibility into edge function failures
- ❌ Images mismatched with recipe content
- ❌ Quota system non-functional

### After
- ✅ Recipe generation working end-to-end
- ✅ Comprehensive logging for debugging
- ✅ Images match recipe content
- ✅ Server-authoritative quota enforcement

---

## Related Documentation

- Security Hardening Plan: `SECURITY_HARDENING_PROGRESS.md`
- Edge Function Logs: Supabase Dashboard → Functions → `ai-generate-text` → Logs
- Quota System: `supabase/migrations/038_create_quota_tables.sql`
- Image Generation: `services/flux.ts`, `services/recipeGeneration.ts`

---

## Next Steps

See `SECURITY_HARDENING_PROGRESS.md` for remaining Phase 2 and Phase 3 items:
- Map 402/429 status codes to UI (paywall/quota messages)
- Add subscription validation to Edge Functions
- Implement encryption for local data
- Add CI/CD guardrails (secret scanning, bundle audit)


