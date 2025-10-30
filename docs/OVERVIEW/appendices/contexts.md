# Context Providers

| File | What it does | Notes |
| --- | --- | --- |
| [contexts/ThemeContext.tsx](../../contexts/ThemeContext.tsx) | Provides light/dark/system theming via SecureStore persistence. | Watches OS theme when `useSystemTheme` enabled and exposes `useTheme` hook. |
| [contexts/index.ts](../../contexts/index.ts) | Barrel export for context providers. | Currently exports only `ThemeProvider`/`useTheme`. |
