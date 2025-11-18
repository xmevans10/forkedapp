# Cooking Mode State Management Plan

## 1. Objectives
- Keep cooking sessions reliable across launches: users must return to the exact recipe step, timers, and contextual data even if the app/background process is killed.
- Capture trustworthy completion metrics (per recipe, aggregated totals, streaks) that sync to Supabase for profile surfaces and future gamification.
- Leverage existing Expo + React Native stack (zustand, AsyncStorage, Supabase, expo-notifications, expo-router) to minimize net-new tech and keep implementation predictable for QA.

## 2. Product Requirements
### 2.1 Primary user flows
- **Start cooking**: tap "Cook" on a recipe, confirm servings/options, transition into Cooking Mode with first step and timers primed.
- **Mid-session exit/re-entry**: user minimizes or force-closes the app. On relaunch, they should be redirected to Cooking Mode with persisted state (step index, timer info, any checklist data) after biometric/app lock is satisfied.
- **Complete session**: finishing the last step should mark the recipe complete locally, queue metrics for Supabase (total completions, last cooked timestamp), and optionally prompt for notes.
- **Manual exit**: if a user intentionally leaves Cooking Mode (ex: hits “Exit Cooking”), we capture the timestamp, optionally save progress for recovery, and confirm they truly want to leave (prevent accidental exits).

### 2.2 MVP functional scope
- Resume support for exactly **one active cooking session per user/device**; multi-recipe concurrency is out of scope for MVP.
- Persist: active recipe metadata, servings, dietary adjustments, list of step objects with completion flags, timers (ETA, elapsed), utensil/ingredient checklist states, and session start time.
- Track completions: write a rolling counter per recipe, per user, plus global `totalCookedRecipes` and `lastCookedAt`.
- Push local completion metrics to Supabase when connectivity resumes; keep a small offline queue (max 20 entries) to avoid data loss.
- Provide a quick-entry CTA on the home/dashboard if a session is active (`Resume Cooking` CTA with step summary).
- Analytics events for start/resume/complete/abandon to monitor funnel.

### 2.3 Non-goals (deferred)
- Multi-device live syncing of in-progress sessions.
- Detailed timer notifications while the app is fully terminated (beyond scheduled local notifications).
- Collaborative cooking sessions or sharing state across users.

## 3. State Architecture
### 3.1 Store approach
- Extend existing zustand pattern (`stores/recipe`) by adding a `cookingModeSlice` composed into the root store; use `persist` with `AsyncStorage` and versioning for migrations.
- Expose hooks/selectors (e.g., `useCookingModeStore((s) => s.activeStep)`) to keep components lean and prevent unnecessary rerenders.

### 3.2 Proposed state shape (TypeScript)
```ts
type TimerState = {
  id: string; // per step or ingredient timer
  label: string;
  targetAt: number | null; // epoch ms when timer ends
  remainingMs: number;
  lastTickedAt: number; // to recover while app was backgrounded
  status: 'idle' | 'running' | 'paused' | 'completed';
};

type CookingModeState = {
  sessionId: string | null;
  recipeId: string | null;
  recipeName: string | null;
  servings: number;
  startedAt: number | null;
  lastPersistedAt: number | null;
  stepIndex: number;
  steps: Array<{
    id: string;
    text: string;
    durationMs?: number;
    status: 'pending' | 'in_progress' | 'done' | 'skipped';
    notes?: string;
  }>;
  ingredientChecklist: Record<string, boolean>;
  utensilChecklist: Record<string, boolean>;
  timers: Record<string, TimerState>;
  sessionStatus: 'idle' | 'active' | 'completed' | 'abandoned';
  completionHistory: Array<{
    recipeId: string;
    completedAt: number;
    durationMs: number;
    source: 'local' | 'synced';
    supabaseSyncState: 'pending' | 'syncing' | 'synced' | 'failed';
  }>;
};
```

### 3.3 Core actions
- `startCooking({ recipeId, steps, servings, checklists })`: initializes session, resets timers, schedules local notifications via `expo-notifications`.
- `advanceStep()` / `goToStep(index)`: updates `stepIndex`, flips previous step to `done`.
- `updateStepStatus(stepId, status)` and `addStepNote`.
- `toggleChecklist(type, itemId, value)`.
- `startTimer(timerId)` / `pauseTimer` / `completeTimer`: handles `targetAt` math so timers continue when app is backgrounded; schedule/cancel notifications accordingly.
- `markSessionCompleted({ completionNote })`: updates `sessionStatus`, appends to `completionHistory`, increments local aggregates.
- `resumeSessionFromStorage()` + `hydrateFromPersisted`: called when app boots; if `sessionStatus === 'active'`, navigate to Cooking Mode screen with stored state.
- `recordCompletionSyncResult(historyId, status)` to keep Supabase queue accurate.
- `resetSession()` to fully clear state (only after confirm + any pending sync flush).

### 3.4 Derivations/selectors
- Derived selectors for `activeStep`, `progressPercent`, `activeTimers`, `resumeCardData`.
- Keep selectors colocated in `stores/recipe/selectors/cookingMode.ts` for reuse.

## 4. Persistence & Resume Strategy
- Use `zustand/persist` with `createJSONStorage(() => AsyncStorage)` and `partialize` to persist only cooking-relevant slices + `completionHistory`.
- Store a schema version (`cookingModeSchemaVersion`). On mismatch, migrate `AsyncStorage` data or discard stale sessions.
- Capture `AppState` transitions: on `background` we call `flushSessionSnapshot()` to persist immediately (protect against OS kill).
- On launch, before rendering home, check `useCookingModeStore.getState().sessionStatus`. If `active`, deep-link user to Cooking Mode (after optional modal).
- Provide manual resume entry via a global CTA: home feed, notifications tab, and optionally a persistent bottom sheet.
- TTL rules: if a session has been inactive for >12 hours, mark as `abandoned`, keep data for analytics but do not auto-resume (show resume prompt instead).
- Handle recipe deletions: if the recipe referenced in an active session is missing, show a safe fallback (“Recipe unavailable”) and prompt to exit; log event.
- Timers: when rehydrating, recompute `remainingMs` using `targetAt - Date.now()`. If negative, mark as `completed` and deliver a missed notification banner.

## 5. Completion Tracking & Analytics
- Maintain counters in store: `totalCookedRecipes`, `recipesCookedPerWeek`, `currentStreak`.
- On `markSessionCompleted`, append entry to `completionHistory` and push to Supabase via an RPC (reuse Supabase client from `services/supabase.ts`).
- Supabase schema recommendations:
  - `user_cooking_stats`: columns `user_id`, `total_completed`, `last_cooked_at`, `current_streak`, `updated_at`.
  - `recipe_completion_events`: columns `id`, `user_id`, `recipe_id`, `duration_ms`, `completed_at`, `source` (mobile/app_version).
- Sync algorithm: background task (use `expo-task-manager` or lean timer) drains local queue when online. Use exponential backoff, cap retries, mark `failed` for manual review.
- Analytics (Segment/Sentry breadcrumbs if installed): log `CookingModeStarted`, `CookingModeResumed`, `CookingModeCompleted`, `CookingModeAbandoned` with metadata (recipe id, step count, duration, timers used).

## 6. Implementation Roadmap
1. **Product spec alignment** – finalize session UX (resume prompts, exit confirmations, completion modals) with design + QA to lock copy and flows.
2. **Schema & slice scaffolding** – create `stores/recipe/slices/cookingModeSlice.ts`, define state shape/interfaces, hook into `useRecipeStore`.
3. **Persistence wiring** – add `partialize` entry, migrations, and hydration helpers; write unit tests for serialization/deserialization + TTL logic.
4. **Navigation glue** – add resume guard in the root layout/initial route (expo-router). Provide `ResumeCookingCard` component referencing selectors.
5. **UI integration** – update Cooking Mode screen to read from store; ensure timers + checklists use actions instead of local component state.
6. **Completion sync service** – implement `services/cookingCompletionSync.ts` to drain queue, call Supabase RPC, update store with results, and surface errors (toast + Sentry).
7. **Notifications + background** – integrate `expo-notifications` scheduling/canceling tied to timers, handle permissions edge cases gracefully.
8. **QA + analytics** – write Jest tests for store/actions, add detox/e2e scenario for resume, verify analytics events + Supabase writes in staging.

## 7. Potential Hurdles & Mitigations
- **OS killing backgrounded apps**: rely on immediate persistence on `background` + using scheduled local notifications so timers survive; consider `expo-notifications`’s minimal scheduling window limitations.
- **AsyncStorage corruption/size**: keep payload <100KB by persisting only essential state; compress checklists if needed; add guard to drop corrupt JSON with Sentry alert.
- **Conflict between local sessions and remote completions**: since MVP is single-device, prefer “last-write wins”; still store `remoteUpdatedAt` to prepare for future multi-device.
- **User privacy & analytics**: recipe completion data is PII; ensure Supabase row-level security continues to enforce per-user access, and avoid logging sensitive notes in analytics.
- **Edge-case completions**: if user completes recipe offline and app is deleted before syncing, metrics lost; mitigation: encourage sign-in-only cooking mode so completions can sync once reinstalled (non-MVP).
- **Network/API failures**: design completion sync queue with retries/backoff and Sentry logging; show subtle badge if metrics are pending.
- **Time drift**: timers rely on device clock; record `deviceTimeOffset` upon start vs Supabase server to detect large drift; warn users if >5 minutes difference.

## 8. Testing & Verification
- **Unit tests**: coverage for slice actions (start/resume/advance/complete), persistence migrations, TTL logic, queue operations (pending → synced).
- **Integration tests**: RN Testing Library tests for Cooking Mode screen to ensure UI reflects store state; add deep-link test to confirm resume CTA navigates.
- **End-to-end**: Detox (or current e2e setup) scenario: start session, background app (simulate by remounting), confirm resume, finish recipe, verify Supabase mock receives completion payload.
- **Analytics validation**: add Jest mock to assert logging functions called with expected payloads.
- **Manual QA checklist**: include cases for timers hitting while app closed, offline completions, user uninstall/reinstall, TTL expiry, and corrupted store recovery.

## 9. Definition of Done
- Users can close/reopen the app and automatically resume their in-progress cooking session without losing progress or timers.
- Total completions per user/recipe appear in Supabase and update relevant profile surfaces.
- QA sign-off on resume flows, completion tracking, and analytics events; monitoring dashboards (Sentry alerts, Supabase health) configured for post-launch.
- Documentation for the store (README snippet in `stores/recipe/README.md`) and runbook entry outlining how to debug stuck sessions or sync failures.

