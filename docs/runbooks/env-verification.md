# Environment Verification Runbook

Use this checklist whenever onboarding a new developer machine, rotating API keys, or investigating environment-related bugs.

## 1. Environment Variables

> **Note:** Developers must create their own `.env.local` file (not committed to repo). Copy variable names from this runbook and obtain actual keys from the team or Supabase/Google Cloud dashboards.

1. Create `.env.local` in the project root (this file is gitignored).
2. Add the following variables:
   - `EXPO_PUBLIC_SUPABASE_URL=https://xfredxwoohlabzvopfkw.supabase.co`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon-key>` (get from Supabase dashboard)
   - `GEMINI_API_KEY=<server-issued Gemini key>` (get from Google Cloud)
   - Optional model overrides:
     - `EXPO_PUBLIC_GEMINI_TEXT_MODEL`
     - `EXPO_PUBLIC_GEMINI_TEXT_FALLBACK_1`
     - `EXPO_PUBLIC_GEMINI_TEXT_FALLBACK_2`
     - `EXPO_PUBLIC_GEMINI_IMAGE_MODEL`
     - `EXPO_PUBLIC_GEMINI_IMAGE_FALLBACK`
3. **Important:** Restart Expo after editing env vars so `app.config.ts` picks up the new values. Changes won't apply until Metro is restarted.

## 2. Diagnostics Screen Sanity Check

1. Launch the app and open **Settings → Diagnostics**.
2. Under **Environment Health**, verify:
   - Supabase URL matches `xfredxwoohlabzvopfkw`.
   - Gemini API key shows as "Configured".
   - App scheme is `forked`.
   - **Schema Health** shows "✓ OK" (green checkmark).
   - No warnings appear in the red warning box.
3. Tap **Re-run Connection Test** and confirm the success message.

> If you see a warning or schema health failure:
> - Fix the env variable locally.
> - If schema health fails, see Section 7 (Troubleshooting Missing Columns).
> - Rebuild / restart Expo.
> - Re-open Diagnostics until the warning clears.

## 3. Gemini Quota Smoke Test

1. Ensure `GEMINI_API_KEY` is valid.
2. Use the **Create** screen to generate a recipe.
3. Confirm telemetry logs show `gemini_request_success` events for both text and image models.
4. Visit Diagnostics → Gemini Quota Status to make sure failure counters remain at `0/3`.

## 4. Metro Cache Reset (if UI seems stale)

1. Stop Expo CLI.
2. Run `rm -rf node_modules/.cache/metro`.
3. Start Expo with `npx expo start --clear`.

## 5. When Things Still Fail

- Double-check that the app is using the `forked` scheme (`app.config.ts`).
- Make sure the Supabase project is running (status "Active" in the dashboard).
- Re-run `npm install` to ensure native modules match the Expo SDK.
- Consult `app/diagnostics.tsx` for additional warnings or error messaging.

Document any deviations or additional troubleshooting steps here so the whole team benefits from the findings.

---

## 6. Gemini Quota Exhaustion Recovery

If image generation is auto-disabled due to quota failures:

1. Open **Diagnostics → Gemini Quota Status**.
2. Check failure counts:
   - If **Image Failures** reaches `3/3`, image generation is auto-disabled.
   - **Next Retry** shows when the cooldown expires (based on `GEMINI_QUOTA.RETRY_AFTER_MS` in `constants/config.ts`).
3. **Recovery options:**
   - **Wait:** Let the retry timer expire, then attempt generation again.
   - **Reset State:** Tap "Reset State" in Diagnostics to clear failure history immediately.
   - **Rotate Key:** Update `GEMINI_API_KEY` in `.env.local` with a fresh key from Google Cloud, then restart Expo.
   - **Manual Disable:** Set `GEMINI_QUOTA.IMAGE_GENERATION_ENABLED = false` in `constants/config.ts` to skip image generation entirely (text-only recipes).
4. **Force Enable (use with caution):** Tap "Force Enable" in Diagnostics to override auto-disable. Only use if you're confident quota has been restored.

**Note:** Quota errors typically indicate API key limits or billing issues in Google Cloud. Check your project's quota dashboard for details.

---

## 7. Troubleshooting Missing Columns

**Symptom:** Console logs show PostgreSQL error code `42703` or messages like "column 'meal_type' does not exist" or "missing metadata columns."

**Cause:** The database schema is missing the metadata columns added by migration `014_add_recipe_metadata_fields.sql`.

**Fix:**

1. Verify you're connected to the correct Supabase project (`xfredxwoohlabzvopfkw`):
   - Check **Diagnostics → Environment Health → Project Ref**.
   - Should match `xfredxwoohlabzvopfkw` (starts with X).
2. Apply the missing migration:
   - Option A: Use MCP Supabase tool to apply `supabase/migrations/014_add_recipe_metadata_fields.sql` to project `xfredxwoohlabzvopfkw`.
   - Option B: Manually run the SQL in the Supabase dashboard SQL editor.
3. Verify columns exist:
   ```sql
   SELECT column_name FROM information_schema.columns 
   WHERE table_name = 'recipes' 
   AND column_name IN ('meal_type', 'spice_level', 'course_type', 'custom_tags');
   ```
   Should return 4 rows.
4. Restart the app to clear the schema validation error.
5. Re-open Diagnostics and confirm **Schema Health** shows "✓ OK".
