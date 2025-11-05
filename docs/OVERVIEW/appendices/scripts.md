# Scripts

| File | What it does | Notes |
| --- | --- | --- |
| [scripts/bot-recipe-generator.ts](../../scripts/bot-recipe-generator.ts) | CLI to generate & post recipes as the bot user. | Loads env files, uses Gemini + Supabase, with verbose diagnostics for CI. |
| [scripts/bot-recipe-generator-v2.ts](../../scripts/bot-recipe-generator-v2.ts) | Updated bot generator pipeline (experimental). | Adds improved visual diversity + error handling; requires same env vars. |
| [scripts/bot-api-server.ts](../../scripts/bot-api-server.ts) | Simple HTTP server exposing bot generation endpoints. | Lets external automation hit recipe generation without React Native context. |
| [scripts/check-forbidden-imports.ts](../../scripts/check-forbidden-imports.ts) | Scans source for deprecated/legacy imports. | Intended for CI or pre-commit to block regressions. |
| [scripts/cleanup-recipes.ts](../../scripts/cleanup-recipes.ts) | Maintenance tool to prune invalid or duplicate recipes. | Uses service helpers; expects service role key. |
| [scripts/update-unlimited-credits.ts](../../scripts/update-unlimited-credits.ts) | Grants unlimited quota to specified users. | Interacts with Supabase quota tables. |
| [scripts/deploy-bot-function.sh](../../scripts/deploy-bot-function.sh) | Deploys Supabase `bot-recipe-poster` Edge Function without JWT requirement. | Useful for GitHub Actions cron jobs. |
| [scripts/audit-call-graph.js](../../scripts/audit-call-graph.js) | Builds export usage map using TypeScript compiler API. | Outputs JSON with export declarations and reference counts. Run with `node scripts/audit-call-graph.js [output-path]` (defaults to `.audit/call-graph-unused.json`). Compare output between audits to track unused exports. |
| [scripts/tsconfig.json](../../scripts/tsconfig.json) | ts-node config for scripts (CommonJS + path aliases). | Mirrors project aliases for CLI compatibility. |
