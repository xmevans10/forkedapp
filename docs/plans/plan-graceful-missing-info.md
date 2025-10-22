# Plan: Graceful Handling of Missing Recipe Information

## Context
- Ingredient names occasionally render as blank despite Gemini responses containing valid `{ name, amount, unit }` data.
- Recipe images frequently fail (429 quota error or null URL) without a polished fallback or retry flow.
- Validation logs show malformed recipe warnings (`imageUrl: Invalid input: expected string, received null`) that confuse QA and clutter telemetry.
- Goal: fully harden the ingredient + image pipeline so end-users see complete recipes, QA receives useful diagnostics, and future regressions are caught early.

---

## Phase 0 – Diagnostics & Baseline (0.5 day)
1. **Capture raw payloads**
   - Instrument `generateRecipeWithQuotaCheck` to temporarily dump the first 3 generated recipes (AI + manual) to `temp/debug-recipes.json`.
   - Include `ingredients`, `imageUrl`, and validation status for each step.
2. **Telemetry review**
   - Pull last 7 days of `malformed_recipe` and `image_generation_skipped` events; categorize by reason.
3. **UI verification**
   - Record screenshots of RecipeModal + RecipeCard for failing sample (“chocolate chip pancakes”) to document current symptom.

---

## Phase 1 – Ingredient Normalization (1 day)
1. **Validation updates (`utils/validation.ts`)**
   - Amend `sanitizeRecipe` to:
     - Map every ingredient to `{ name: value ?? 'ingredient', amount: '', unit: '' }`.
     - Accept legacy shapes (`{ item }`, `{ name }`, `{ label }`) and trim whitespace.
   - Extend `formatIngredientDisplay` fallback order: `name` → `item` → `"ingredient"`.
2. **Unit tests**
   - Add coverage in `utils/__tests__/validation.test.ts` for:
     - Legacy `{ item }` entries.
     - Empty string names.
     - Null/undefined ingredient arrays.
3. **Runtime logs**
   - Log a warning (once per session) when an ingredient is auto-filled, including recipe ID and original payload for debugging.
4. **UI integration**
   - Ensure **all** ingredient rendering (RecipeModal, manual builder preview, share text) calls `formatIngredientDisplay`.

Deliverable: Ingredients always show label text; malformed input recorded with actionable telemetry.

---

## Phase 2 – Image Fallback & Retry (1.5 days)
1. **Generation pipeline (`services/recipeGeneration.ts`)**
   - Separate Gemini errors: quota vs. transport vs. validation.
   - When image unavailable:
     - Return structured result `{ skipped: true, reason: 'quota' | 'api-error' | 'unknown', retryAfterMs }`.
2. **Quota interaction**
   - When reason is `quota`, call `recordImageFailure` and bubble upcoming retry timestamp.
3. **Recipe UI (`app/recipe/[id].tsx`)**
   - Show contextual banner:
     - Quota: “Image generation paused – auto-retry in X mins.”
     - API error: “Image failed – tap to retry now.”
   - Add CTA button invoking a `regenerateImage` handler; disable when quota skip active.
4. **Telemetry**
   - New events: `recipe_image_retry_clicked`, `recipe_image_retry_success`, `recipe_image_retry_failed`.
5. **Manual entry safeguards**
   - When authors upload/enter manual recipes without images, ensure placeholder text reads “No image provided yet” (distinct from failure banner).

Deliverable: Users understand why image missing and have a retry path; quota cooldown respected without confusion.

---

## Phase 3 – Robust Recipe Validation (1 day)
1. **`validateRecipe` enhancements**
   - Treat `null` image URLs as acceptable when paired with a skip reason.
   - Clearly categorize invalid fields (ingredients, steps, metadata) and include reason codes.
2. **Centralized error propagation**
   - In `RecipeModal`, switch malformed warning to a non-blocking toast with detailed reason and link to diagnostics.
3. **Diagnostics surface (`app/diagnostics.tsx`)**
   - Add “Latest recipe validation issues” list pulling from local telemetry buffer.
4. **Telemetry filters**
   - Ensure `malformed_recipe` event attaches sanitized payload and reason code.

Deliverable: Validation handles optional fields gracefully, logs remain actionable, and QA can quickly identify data quality issues.

---

## Phase 4 – Regression & QA (0.5 day)
1. **Automated tests**
   - Snapshot tests for RecipeModal ingredients with mixed data.
   - Jest test simulating image retry flow (mock service).
2. **Manual QA checklist**
   - Generate AI + manual recipe.
   - Force image quota skip and verify messaging + retry disabled.
   - Force API failure (mock) and ensure retry works.
3. **Runbook update**
   - Update `docs/runbooks/schema-recovery.md` with new steps for investigating ingredient/image issues.

Deliverable: QA confidence restored; future regressions caught promptly.

---

## Milestones & Owners
| Weekday | Task | Owner |
|---------|------|-------|
| Day 0.5 | Baseline diagnostics | SWE + QA |
| Day 1.5 | Ingredient normalization | SWE |
| Day 3 | Image fallback & UI updates | SWE + Designer |
| Day 4 | Validation refinements | SWE |
| Day 4.5 | QA & runbook | QA |

---

## Success Metrics
- 0 occurrences of ingredient labels rendering blank in telemetry over 7 days.
- Image retry CTA reduces “image_generation_skipped” events by 50% week-over-week.
- Validation logs shift from “malformed” to categorized warnings with <5% of recipes flagged.

