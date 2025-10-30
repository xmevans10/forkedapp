# Risks, Smells & Recommended Follow-ups

## Highest-Risk Issues

| Risk | Why it matters | Suggested fix |
| --- | --- | --- |
| **Cookbook uses recipe title as primary key** (`stores/recipeStore.ts`) | Duplicate titles overwrite/remove each other in saved recipes, leading to data loss and sync confusion. | Store cookbook entries by stable ID (Supabase `id` or generated UUID) and migrate existing AsyncStorage data. |
| **Image generation billed twice** (`services/recipeGeneration.ts`) | `logUsage` is called in both `generateRecipeImageWithQuotaCheck` and `regenerateRecipeImage`, potentially double-counting the same image run. | Ensure logging happens only once per successful image generation; pass context to avoid duplicate entries. |
| **Difficulty type mismatch** (`components/recipe/RecipeCard.tsx`) | Recipe card expects difficulty `1|2|3|4`, while data uses `'easy'|'medium'|'hard'`. | Align types and presentation to avoid incorrect UI or runtime coercion. |
| **Environment requirements undocumented** | Bot scripts, Supabase functions, and AI integrations rely on many env vars. Without a `.env.example`, onboarding and CI setup are brittle. | Publish `.env.example` with required keys and update docs/README with configuration steps. |
| **Verbose debug logging shipped to production** (`app/edit-profile.tsx`, `services/recipeGeneration.ts`, others) | Console logs with sensitive payloads (bio updates, costs) clutter diagnostics and can leak data if Sentry captures them. | Remove or guard debug logs behind dev flags before release. |
| **Limited automated test coverage** | Core flows (navigation guards, feed pagination, AI error paths) are untested, risking regressions. | Prioritise integration/UI tests and run them in CI. |

## Additional Smells

- `services/billing.ts` imports `logTelemetry` but never uses it—clean up or integrate analytics.
- `scripts/bot-api-server.ts` exposes HTTP endpoints without auth; lock down before exposing beyond CI.
- `constants/randomPrompts.ts` centralises prompts, but Supabase Edge Function still embeds its own prompt logic—keep them in sync.
- `services/cleanup.ts` and other maintenance scripts require service-role keys; document safe usage to avoid accidental production data loss.
- Multiple screens (feed, profile, detail) exceed several hundred lines; consider breaking into subcomponents/hooks for readability.

## Backlog Plan

### Next 30 Days
1. Refactor cookbook storage to use recipe IDs, including migration script for existing AsyncStorage data.
2. Fix duplicate `logUsage` calls for image generation and remove lingering debug logs.
3. Publish `.env.example` documenting required variables for app, scripts, and Supabase functions.
4. Add focused Jest tests for cookbook persistence, quota state error paths, and recipe generation failure cases.

### 30–60 Days
1. Break large screens (`create.tsx`, `recipe/[id].tsx`, `profile.tsx`) into smaller components/hooks.
2. Align difficulty typing across data models and UI, adding validation to prevent mismatched values.
3. Introduce ESLint + Prettier and enforce them via CI alongside `check:imports`.
4. Implement Detox (or Expo E2E) smoke tests covering sign-in → create → publish → remix flows.

### 60–90 Days
1. Harden bot tooling: add integration tests or simulated runs for `bot-api-server` and Edge Function inputs.
2. Expand analytics pipeline (wire `logTelemetry` to Sentry/Mixpanel) for real-time usage tracking.
3. Document and automate Supabase migration verification (e.g., script checking required functions/tables).
4. Evaluate push notification roadmap (currently disabled) and design opt-in/permission flow if enabling.

Tackling these items will reduce data integrity issues, improve observability, and boost confidence in future changes.
