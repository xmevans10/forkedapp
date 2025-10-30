# Build, Tooling & Configuration

## NPM Scripts

| Script | Command | What it does |
| --- | --- | --- |
| `start` | `expo start` | Launch Metro bundler with Expo dev tools. |
| `android` | `expo run:android` | Build & run the Android app (Gradle). |
| `ios` | `expo run:ios` | Build & run the iOS app (Xcode). |
| `web` | `expo start --web` | Run Expo web preview. |
| `test` | `jest` | Execute the Jest test suite once. |
| `test:watch` | `jest --watch` | Run Jest in watch mode. |
| `check:imports` | `ts-node scripts/check-forbidden-imports.ts` | Fails if deprecated `legacy/` or `infographicPromptBuilder` imports are present. |
| `test:quota` | `jest services/__tests__/quotaState.test.ts` | Runs only the quota state unit tests. |
| `bot:post` | `ts-node scripts/bot-recipe-generator.ts` | Generates and posts recipes as the bot user (requires Supabase/Gemini/Flux env vars). |
| `bot:post-v2` | `ts-node scripts/bot-recipe-generator-v2.ts` | Experimental bot pipeline with richer prompts. |
| `bot:server` | `ts-node scripts/bot-api-server.ts` | Starts a lightweight HTTP server exposing bot endpoints for automation. |
| `deploy:bot-function` | `supabase functions deploy bot-recipe-poster --no-verify-jwt` | Deploys the public Edge Function used by cron jobs. |

## Bundler & Transforms

- **Metro**: [`metro.config.js`](../../metro.config.js) wraps Expo defaults with `withNativeWind` and aligns resolver aliases with TypeScript paths.
- **Babel**: [`babel.config.js`](../../babel.config.js) uses `babel-preset-expo` plus `module-resolver` for alias support in JS tooling.
- **TypeScript**: [`tsconfig.json`](../../tsconfig.json) runs in strict mode, `moduleResolution: bundler`, includes alias mapping, excludes `supabase/functions/**`. Scripts use [`scripts/tsconfig.json`](../../scripts/tsconfig.json) (CommonJS) so ts-node respects aliases.

## Styling

- **NativeWind/Tailwind**: [`tailwind.config.js`](../../tailwind.config.js) scans `App.*`, `app/**/*`, and `components/**/*`, adds brand colours/shadows, and uses the NativeWind preset.
- **Design Tokens**: Colours (`constants/colors.ts`), typography, spacing, motion, and recipe-specific tokens feed base components. `global.css` simply imports Tailwind layers.
- **Skeletons**: Dedicated components (`ProgressiveRecipeSkeleton`, `SkeletonLoader`) keep loading states cohesive.

## Testing & Tooling

- **Jest**: [`jest.config.js`](../../jest.config.js) uses `jest-expo`, extends transform ignore list for Expo modules, and maps aliases (`@components`, `@qa`, etc.). [`jest.setup.ts`](../../jest.setup.ts) mocks reanimated, FlashList, Lottie, Skia, Expo Haptics, and Expo Router navigation helpers.
- **Test Coverage**:
  - Root `__tests__`: analytics, formatting, import smoke test, recipeTokens.
  - Services tests cover auth, configuration models, quota state, recipe generation, and recipes (using mock Supabase client).
  - Store tests validate recipe generation happy path.
  - Utils tests focus on validation sanitisation.
  - No UI or end-to-end automation yet; manual QA evidence lives in `qa-evidence/`.
- **Static Checks**: `check:imports` blocks known-deprecated modules. No ESLint/Prettier configuration is bundled—code style relies on TypeScript + developer discipline.

## Build Outputs & Delivery

- `expo run:*` commands produce native projects under `android/` and `ios/`. No EAS workflow committed.
- Supabase Edge Functions must be deployed separately (`supabase functions deploy ...`). Scripts assume CLI access and appropriate secrets.

## Suggested Enhancements

1. Add ESLint + Prettier to standardise style and catch dead code (`console.log` debugging, unused imports).
2. Introduce CI (GitHub Actions) to run `npm test`, `npm run check:imports`, and TypeScript type checks on pull requests.
3. Expand Jest coverage to include store failure scenarios, services edge cases, and screen-level rendering with React Native Testing Library.
4. Consider squeezing environment requirements into a tracked `.env.example` to speed onboarding for scripts and bot functions.
