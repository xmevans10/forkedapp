# Telemetry Event Reference

Centralised reference for client-side telemetry emitted by the Forked app. Use this as the source of truth when adding dashboards, alerts, or QA checks.

## Authentication

| Event | Payload | Notes |
|-------|---------|-------|
| `auth_oauth_success` | `{ provider: 'google' \| 'apple' }` | Fired after Supabase OAuth flow succeeds. |
| `auth_oauth_error` | `{ provider: string, message: string }` | Fired when an OAuth attempt fails or is cancelled. |
| `password_reset_request` | `{ emailDomain: string, method: 'email' }` | Logged when a password reset email is requested. Domain only (no full email) for privacy. |
| `password_reset_error` | `{ emailDomain: string, message: string }` | Logged when reset email dispatch fails. |
| `password_reset_complete` | `{ method: 'email' }` | Logged after a user successfully sets a new password via the recovery flow. |
| `account_delete_requested` | `{ userId: string }` | Emitted when the user confirms account deletion. |
| `account_delete_completed` | `{ userId: string }` | Emitted after user data cleanup/sign-out completes. |

## Gemini Quota & AI Pipeline

| Event | Payload | Notes |
|-------|---------|-------|
| `gemini_request_success` | `{ modelType: 'text' \| 'image', modelName: string, latency: number }` | Logged for every successful Gemini request. |
| `gemini_request_error` | `{ modelType, modelName, latency, errorType, errorMessage }` | Logged for failed Gemini calls. |
| `gemini_quota_failure` | `{ modelType, modelName, autoDisableTriggered, timestamp }` | Recorded when a quota-related failure occurs. |
| `gemini_auto_disabled` | `{ modelType: 'image', failures: number, timestamp }` | Image generation auto-disabled after hitting threshold. |
| `gemini_auto_recovery_attempt` | `{ modelType: 'image', cooldownElapsed: number, timestamp }` | Logged when cooldown elapses and auto-recovery triggers. |
| `gemini_quota_manual_reset` | `{ timestamp }` | Manual reset from diagnostics or tooling. |
| `gemini_force_enabled` | `{ modelType: 'image', timestamp }` | Logged when diagnostics force-enables image gen. |
| `image_generation_skipped` | `{ reason: string, nextRetryTime?: number, timestamp }` | Fired when we skip image generation due to quota/cooldown/feature flag. |

## Image Generation (Flux)

| Event | Payload | Notes |
|-------|---------|-------|
| `flux_prompt_sent` | `{ recipeTitle: string, prompt: string, promptLength: number, modelParams: { width, height, prompt_upsampling, safety_tolerance, output_format }, timestamp: number }` | Logged before each BFL API call for debugging and prompt engineering. Full prompt text included for quality review. |

## Manual & Remix Flows

| Event | Payload | Notes |
|-------|---------|-------|
| `manual_recipe_started` | `{}` | User switched to manual creation. |
| `manual_recipe_created` / `manual_recipe_synced` | `{ temp_id, db_id? }` | Emitted during manual creation pipeline. |
| `remix_started` / `remix_completed` / `remix_failed` | `{ originalRecipeId, remixRecipeId? }` | Tracks remix lifecycle. |

## Operational

| Event | Payload | Notes |
|-------|---------|-------|
| `migration_skipped` | `{ user_id, reason }` | User’s local draft migration skipped. |
| `migration_error` | `{ user_id, error }` | Migration failure details for debugging. |

> **Tip:** When adding new telemetry, update this document and ensure payloads avoid PII (hash or omit sensitive fields). Keep the payloads small and consistent to simplify downstream analytics.
