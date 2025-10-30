# Testing & Quality

## Automated Tests (Current Coverage)

| Layer | Files | Focus |
| --- | --- | --- |
| Root utilities | `__tests__/analytics.test.ts`, `__tests__/formatting.test.ts`, `__tests__/recipeTokens.test.ts`, `__tests__/imports.test.ts` | Analytics event helpers, formatting utilities, design tokens, dependency import smoke test. |
| Services | `services/__tests__/auth.test.ts`, `recipeGeneration.test.ts`, `recipes.test.ts`, `quotaState.test.ts`, `configModels.test.ts` | Supabase auth mocks, recipe generation flow, feed/draft operations, quota state behaviour, config validation. |
| Stores | `stores/__tests__/recipeStore.test.ts`, `stores/__tests__/authStore.test.ts` | Recipe store generation success path, auth store initialisation/session handling. |
| Utils | `utils/__tests__/validation.test.ts` | Recipe sanitisation/validation edge cases. |

What’s missing:
- No screen/component-level tests with React Native Testing Library (UI/UX regressions go untested).
- No integration tests hitting real Supabase (existing tests rely on heavy mocking).
- No end-to-end coverage (Detox/Appium/EAS) for sign-in → create → publish flows.
- `bot` scripts and Supabase Edge Functions have no automated validation.

## Quality Tooling

- `check:imports` catches deprecated/forbidden modules before merging.
- Strict TypeScript configuration surfaces many type issues, though services still rely on `any` in spots.
- Telemetry (`utils/telemetry`) and Sentry (when configured) provide runtime visibility but are console-only by default.
- Manual QA evidence is stored under `qa-evidence/` (screenshots, reports) indicating heavy manual verification.

## Recommendations

1. **UI Tests** – Add React Native Testing Library coverage for key screens (feed, create, cookbook) checking empty, loading, error states.
2. **Integration Layer** – Mock Supabase via MSW or spin up a test project to exercise recipes/notifications/entitlements end-to-end.
3. **E2E Automation** – Implement Detox smoke tests to cover sign-up, recipe generation, publishing, remixing.
4. **CI Pipeline** – Establish GitHub Actions to run `npm test`, `npm run check:imports`, and `tsc --noEmit`.
5. **Coverage Tracking** – Enable Jest coverage reports to monitor improvements (especially around quota/store logic).
6. **Bot Scripts** – Add lightweight tests or dry-run mode for `bot-api-server` and `bot-recipe-generator-v2` to avoid production regressions.
