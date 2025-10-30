# Repository Structure

Forked is a single Expo application—no Yarn/Nx/Turbo workspaces. Everything lives in the root project and Expo Router drives navigation.

```text
forkedapp2/
├─ app/                 # Expo Router screens (tabs, stacks, modals)
├─ components/          # Shared UI (base design system + feature components)
├─ services/            # Supabase + AI + billing integrations
├─ stores/              # Zustand state containers
├─ hooks/               # Derived data & animation hooks
├─ constants/           # Design tokens, config, prompt lists
├─ utils/               # Helpers (analytics, validation, offline storage)
├─ contexts/            # Theme context provider
├─ scripts/             # ts-node tools (bot automation, cleanup)
├─ supabase/            # Edge Functions and SQL migrations
├─ assets/              # Icons, splash, Lottie animations
├─ docs/                # Handbooks, setup guides, (this cheat-sheet)
└─ qa-evidence/         # Manual QA logs, screenshots, reports
```

## Key Files

| Area | Files | Why it matters |
| --- | --- | --- |
| App entry | [index.ts](../../index.ts), [app/_layout.tsx](../../app/_layout.tsx) | Bootstraps Expo Router, global providers, auth guards, Sentry init. |
| Config | [app.config.ts](../../app.config.ts), [babel.config.js](../../babel.config.js), [metro.config.js](../../metro.config.js), [tsconfig.json](../../tsconfig.json) | Define app metadata, module aliases, NativeWind integration, TypeScript strictness. |
| Navigation | [app/(tabs)/_layout.tsx](../../app/(tabs)/_layout.tsx), [app/settings/_layout.tsx](../../app/settings/_layout.tsx), modal screens | Compose tab + stack navigation, enforce protected routes. |
| State & data | [stores/recipeStore.ts](../../stores/recipeStore.ts), [services/recipeGeneration.ts](../../services/recipeGeneration.ts), [services/recipes.ts](../../services/recipes.ts) | Tie together AI generation, quota checks, Supabase persistence, sync queue. |
| Design system | [components/base/](../../components/base), [constants/colors.ts](../../constants/colors.ts), [global.css](../../global.css) | Base UI primitives with NativeWind/Tailwind styling. |
| Automation | [scripts/](../../scripts) | Bot generators, quota updaters, forbidden import checker, Supabase deploy helper. |
| Backend | [supabase/functions/](../../supabase/functions), [supabase/migrations/](../../supabase/migrations) | Serverless functions and SQL migrations that the app assumes exist. |
| Testing | [jest.config.js](../../jest.config.js), [jest.setup.ts](../../jest.setup.ts), [`__tests__/`](../../__tests__) | Jest Expo configuration, mocks, and current unit tests. |

## Directory Responsibilities

- **`app/`** – All screens organised by Expo Router segments: `(tabs)` for main navigation, nested stacks for settings, standalone modals for preview/generating/search.
- **`components/`** – Reusable UI. `base/` houses primitives; `recipe/`, `create/`, `auth/`, `notifications/`, etc. encapsulate feature widgets (including skeleton loaders).
- **`services/`** – Network and platform logic: Supabase RPCs, AI integrations (Gemini, Flux), billing/Stripe interactions, Superwall abstraction, cleanup helpers.
- **`stores/`** – Zustand stores for auth, recipes/quota, notifications, social graph with persistence configuration.
- **`hooks/`** – Helpers to combine store/service data and animation utilities for UI polish.
- **`constants/`** – App configuration, feature flags, random prompt lists, design tokens.
- **`utils/`** – Telemetry logging, analytics tracking, validation, offline storage and migration helpers.
- **`scripts/`** – ts-node scripts for bot operations, cleanup tasks, quota management, and Supabase function deployment.
- **`supabase/`** – Deno Edge Functions and 20+ SQL migrations shaping tables (recipes metadata, notifications, billing, bot logs, storage policies).
- **`docs/` & `qa-evidence/`** – Project documentation, setup/runbooks, QA artifacts.

Full file inventories live in the [appendices](../appendices/app.md).
