# Plan: Recipe Creation & Content Experience

## Overview
AI-assisted, manual, and remix recipe flows now coexist, but data consistency and UX polish lag behind. Ingredients still render inconsistently, captions are missing, and new metadata fields need tighter integration across surfaces. This plan unifies schema, pipeline, and presentation so authored content feels complete and reliable.

## Objectives
1. Align Supabase schema, TypeScript types, and client stores for ingredients, captions, and metadata.
2. Refine AI/manual/remix flows so new fields persist end to end and preview/edit screens stay in sync.
3. Surface user-authored content (captions, metadata) everywhere recipes appear, including share/export flows.
4. Back changes with validation, telemetry, and QA evidence.

## Workstreams

### A. Schema & Type Alignment
- Ship Supabase migrations for `recipes.caption` (text), ensure columns for meal type/spice level/custom tags match client expectations.
- Update `types/database.ts`, `RecipeInsert`, `RecipeUpdate`, and validation helpers so ingredient objects consistently expose `{ name, amount, unit }` with fallbacks for legacy `{ item }`.
- Normalize fetch/insert paths in `services/recipes.ts`, `stores/recipeStore.ts`, and `services/recipeGeneration.ts` to use a single mapping helper (e.g., `mapIngredientFromDb`).
- Add unit tests in `utils/__tests__/validation.test.ts` covering legacy + new field shapes.

### B. Creation & Editing Flows
- Expand AI + manual forms (`components/create/AIRecipeForm.tsx`, `ManualRecipeForm.tsx`) to collect caption, cuisine/style, meal type, spice level, and custom tags with validation + character counts.
- Ensure preview screens (`app/recipe-preview.tsx`) and draft editing (`app/recipe/[id].tsx`) allow updating these fields before publish.
- Propagate remix defaults (e.g., “Remixed from…”) while keeping fields editable; capture telemetry (`remix_completed`, `caption_added`).
- Integrate image-generation skip messaging by wiring store state into preview/generation UI.

### C. Content Surfaces & Sharing
- Update feed/cookbook/search cards (`components/recipe/RecipeCard.tsx`, `app/(tabs)/index.tsx`, `app/(tabs)/cookbook.tsx`) to display captions and metadata badges with truncation rules.
- Refresh recipe detail layout to show caption, ingredient formatting (`formatIngredient` helper), and new metadata chips.
- Ensure share handlers (`app/recipe/[id].tsx`, `services/share.ts` or share functions) include caption + key metadata in exported text.
- Provide fallbacks for missing data (e.g., “No caption yet”) using brand-approved copy.

### D. QA, Telemetry & Docs
- Create or update QA guides (`qa-evidence/captions-feature.md`, `qa-evidence/recipe-flexibility-checklist.md`) with scenarios covering creation, edit, remix, and share flows.
- Add automated sanity tests (Jest or detox) for ingredient formatting and caption persistence.
- Document new behaviours in `/docs/runbooks/content-authoring.md` so support/dev teams know how to troubleshoot drafts and metadata.

## Dependencies
- Platform resilience plan (env stability, telemetry ingestion).
- Brand plan for updated copy, typography, and spacing tokens.

## Acceptance Criteria
- Ingredients, captions, and metadata persist reliably through creation → preview → Supabase → feed.
- All major UI surfaces render the new fields using a shared formatting helper.
- Share/export flows include caption + relevant metadata.
- QA evidence demonstrates manual, AI, and remix flows with screenshots/logs; automated tests cover core helpers.

## References
- `components/create/*`, `components/recipe/RecipeCard.tsx`, `components/recipe/RemixModal.tsx`
- `app/(tabs)/create.tsx`, `app/recipe-preview.tsx`, `app/recipe/[id].tsx`
- `services/recipes.ts`, `services/recipeGeneration.ts`, `stores/recipeStore.ts`
- `utils/validation.ts`, `qa-evidence/*`
