# Constants & Tokens

| File | What it does | Notes |
| --- | --- | --- |
| [constants/index.ts](../../constants/index.ts) | Barrel export for constants. | Re-exports config, tokens, and `RANDOM_PROMPTS`. |
| [constants/config.ts](../../constants/config.ts) | App configuration + feature flags (Supabase, Gemini, Flux, Superwall). | Reads from env variables; documents quota settings and bot configuration. |
| [constants/colors.ts](../../constants/colors.ts) | Light/dark theme palettes. | Used by `ThemeProvider` and design system. |
| [constants/typography.ts](../../constants/typography.ts) | Font family/size/line-height scale. | Consumed by `Text` component. |
| [constants/spacing.ts](../../constants/spacing.ts) | Spacing scale (4/8pt grid). | Shared across layout styles. |
| [constants/motion.ts](../../constants/motion.ts) | Animation timing and spring presets. | Used in buttons and animation hooks. |
| [constants/recipeTokens.ts](../../constants/recipeTokens.ts) | Recipe-specific colours/radius/spacing tokens. | Maps recipe UI to design system keys. |
| [constants/randomPrompts.ts](../../constants/randomPrompts.ts) | Centralised “I’m feeling lucky” prompt list. | Imported by AI forms; ensures single source of truth for prompts. |
