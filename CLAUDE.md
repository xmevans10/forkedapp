# CLAUDE.md

Guidance for Claude (or any LLM) when contributing to this repository.

## Project Overview
- **Forked** is a React Native + Expo mobile app for generating, remixing, and sharing recipes enhanced by AI.
- Core loop: authenticate → generate (AI or manual) → preview/modify → publish to feed → discover via tabs (Feed, Cookbook, Create, Notifications, Profile).
- Supabase backs auth, data, and storage; Gemini (text) and Flux (image) power AI features with quota-aware safeguards.
- Telemetry, diagnostics, and migration tooling are already in place—extend them instead of reinventing workflows.

## Tech Stack Highlights
- **Runtime**: Expo SDK 54, React Native 0.81, Expo Router (file-based navigation), NativeWind/Tailwind for styling.
- **Language & Tooling**: TypeScript (strict on), tsconfig path aliases (`@components`, `@services`, etc.), Jest + Testing Library.
- **State**: Zustand stores for auth (`stores/authStore.ts`), recipes (`stores/recipeStore.ts`), billing, notifications; persisted via AsyncStorage/SecureStore.
- **Backend**: Supabase JS client (`services/supabase.ts`), SQL migrations under `supabase/migrations/`, custom RPCs for feed/search/counts.
- **AI Services**: Gemini client initialization in `services/gemini.ts`, Flux image generation in `services/flux.ts`, quota enforcement in `services/quotaState.ts`.
- **Observability**: Sentry bootstrap in `app/_layout.tsx`; telemetry helpers live in `utils/telemetry.ts`.

## Repository Structure (working set only)
- `app/` – Expo Router routes. `(tabs)/` defines the five-tab shell; screens like `create`, `cookbook`, `profile`, `recipe/[id]`, `diagnostics`, etc.
- `components/` – Design system (`base/`), creation flows (`create/`), billing/paywall UI, recipe cards, and modal building blocks.
- `stores/` – Zustand stores for auth, recipes (generation + sync queue + migration), billing, notifications.
- `services/` – Supabase CRUD (`recipes.ts`, `user.ts`, `comments.ts`, etc.), AI generation (`recipeGeneration.ts`, `flux.ts`), billing/quota logic, telemetry shims, auth helpers.
- `utils/` – Validation (`utils/validation.ts`), telemetry, formatting, type guards.
- `types/` – Supabase table types (`types/database.ts`), billing types, shared enums.
- `constants/` – Theme palettes, spacing, typography, runtime config (`constants/config.ts`).
- `scripts/` – Node scripts for migration QA, quota tests, bot posting; respect their ENV requirements.
- `docs/`, `qa-evidence/`, `temp/` – Reference plans, runbooks, historical analyses. Cross-check before altering flows.

## Supabase & Data Rules
- Always target project **`xfredxwoohlabzvopfkw`** (see `PROJECT_RULES.md`). Confirm via MCP command before running migrations or scripts.
- Client config pulls from `app.config.ts` → `Constants.expoConfig.extra`. Keep env vars (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`) up to date.
- Apply migrations by authoring SQL under `supabase/migrations/`—do **not** edit schema ad hoc in code.
- Recipe pipeline requires metadata columns (`meal_type`, `spice_level`, `course_type`, `custom_tags`, `caption`). Validation guards throw if schema drifts; fix via migration, not by silencing errors.
- Use service helpers in `services/recipes.ts`, `services/user.ts`, etc. They already handle selective columns, UUID validation, and notification side effects.

## AI Generation & Quota Pipeline
- Text recipes: `services/recipeGeneration.ts` orchestrates Gemini primary + fallback models, JSON parsing, telemetry, and quota checks (`generateRecipeWithQuotaCheck`).
- Images: Flux v1.1 handled through `services/flux.ts`; requires `BFL_API_KEY` and polls until ready. Respect cooldowns/logging in `services/quotaState.ts`.
- Billing/quota: `services/billing.ts` and `services/quotaState.ts` enforce per-tier limits, record successes/failures, and auto-disable on 429 bursts. If you add new AI calls, integrate them here.
- Data integrity: Validate all recipe shapes with `utils/validation.ts` → `RecipeSchema`. Never bypass sanitizer/validator when persisting or rendering.

## UI, Theme, and Navigation
- Theme context (`contexts/ThemeContext.tsx`) persists choice in SecureStore and syncs with system theme; wrap new screens with `useTheme()` colors instead of hard-coding.
- Safe area and gesture setup happens in `app/_layout.tsx`. Use `SafeAreaView` patterns documented in `docs/SAFE_AREA_PATTERNS.md`.
- Styling uses NativeWind class names plus occasional inline styles for dynamic values. Prefer existing tokens from `constants/colors.ts`, `constants/spacing.ts`, `constants/typography.ts`.
- Avoid importing from deprecated `legacy/` paths—`scripts/check-forbidden-imports.ts` will fail if you do.

## Environment & Secrets
- Primary env file: `.env.local` (not committed). Required keys: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `GEMINI_API_KEY`, `BFL_API_KEY`, optional Stripe/Sentry config.
- `app.config.ts` exposes run-time extras; keep new secrets behind env vars and document them in `SUPABASE_SETUP_INSTRUCTIONS.md` or related runbooks.
- Never hardcode API keys or service-role credentials. Node scripts expect `SUPABASE_SERVICE_ROLE_KEY` only when run locally with trusted permissions.
- For Sentry, set `SENTRY_DSN` to activate instrumentation; otherwise initialization logs a warning.

## Development Commands
```bash
# Install deps
npm install

# Run Metro bundler (Expo)
npm run start          # or npm run ios / npm run android for device builds
npm run web            # optional web preview

# Tests & tooling
npm test               # full Jest suite (see services/__tests__)
npm run test:quota     # quota-specific Jest focus
npm run check:imports  # forbidden import guard

# Scripts
npm run bot:post       # Post a bot recipe (requires service role + Gemini key)
ts-node scripts/run-migration-qa.ts  # smoke test recipe migrations
```

## Testing, QA, and Diagnostics
- Jest setup is configured via `jest.config.js` and `jest.setup.ts`; use Testing Library for component tests.
- `qa-evidence/` stores manual test runs—update when touching critical flows.
- `app/diagnostics.tsx` surfaces schema checks, quota state, and health info. Extend this screen rather than creating ad hoc debug UIs.
- When adding migrations or sync logic, update telemetry assertions and run `scripts/run-migration-qa.ts` to verify counts.

## Observability & Telemetry
- Use `utils/telemetry.ts` for structured logging (`logTelemetry`, `logAIRequest`, etc.). Do not `console.log` raw payloads unless wrapped in telemetry.
- Sentry helpers (`services/sentry.ts`) support `initSentry`, `setSentryUser`, `captureException`, and `addBreadcrumb`. Hook any new async workflow into these.
- Important events already emitted: migration lifecycle, quota failures, recipe generation success/fail, manual creation, paywall interactions. Keep naming consistent for downstream dashboards.

## Coding Conventions
- TypeScript: Keep strict mode happy. Leverage shared types from `@types/database` and validators before touching Supabase.
- Async workflows: Centralize side effects in stores/services. For UI components, keep them declarative and delegate heavy lifting to hooks/services.
- State: Use existing Zustand stores or extend them; avoid introducing new global state libraries.
- Sync & migrations: `stores/recipeStore.ts` manages local draft quarantine and retry queue. Any new persistence feature must respect `migrateLocalDraftsToDb`, `enqueueSyncRetry`, and telemetry events.
- Imports: Use path aliases (`@components/...`) and barrel files. Run `npm run check:imports` after touching imports.
- File hygiene: follow existing patterns for comments (brief, intent-focused) and keep new files readable; prefer splitting modules over exceeding ~400-500 LOC.

## Common Pitfalls & How to Avoid Them
- **Blank screens from missing providers**: Ensure new screens live under `ThemeProvider`, `SafeAreaProvider`, and `GestureHandlerRootView` (already provided by root layout).
- **Quota lockouts**: Always call quota helpers when adding AI requests; respect `QuotaExceededError` from `types/billing`.
- **Schema drift**: If you hit Postgres error `42703`, create a migration—do not catch and ignore. Update docs and diagnostics.
- **AsyncStorage limits**: Auth session trimming is deliberate to stay under 2 KB (see `stores/authStore.ts`). Follow the same pattern if persisting new auth-like payloads.
- **Race conditions in migrations**: One-shot guard keys (`migrated:${userId}`) prevent repeats. If you need another migration, use a unique key and log telemetry.
- **Image generation**: Flux poller times out after ~30 seconds; surface retries via `logImageRetry*` helpers and respect cooldown logic in UI.

## Documentation & Runbooks Worth Reading
- `DEVELOPMENT_HANDOFF.md` – historical context + UX expectations.
- `IMPLEMENTATION_SUMMARY.md` – details on recent hardening efforts (validation, migration, telemetry).
- `SUPABASE_SETUP_INSTRUCTIONS.md` and `SENTRY_SETUP.md` – environment checklists.
- `docs/runbooks/` – billing, Gemini quota, diagnostics playbooks.
- `TECHNICAL_PLAN.md` – current roadmap and release blockers (good sanity check before large changes).

## When Uncertain
- Cross-reference existing docs before introducing new patterns.
- Favor extending `services/`, `stores/`, and `utils/validation.ts` rather than duplicating logic.
- Surface open questions via comments/TODOs tagged with context (`// TODO(claude): ...`) so maintainers can follow up.
- If a workflow touches Supabase schema, migrations, or billing, document the change and add telemetry hooks.

Welcome aboard—keep the recipe pipeline reliable, observable, and quota-friendly. 🍳
