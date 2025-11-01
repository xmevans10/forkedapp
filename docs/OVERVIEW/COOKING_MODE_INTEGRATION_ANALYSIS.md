# Forked Cooking Mode Integration – Product & Delivery Plan

**Status**: 🔄 PROPOSAL  
**Date**: January 2026  
**Audience**: Product, Design, Engineering, Data

---

## Executive Summary
- Cooking mode exists as a polished component (`CookingStepperSheet`) but feels hidden and inconsistent. Users can only reach it from cookbook flows and the default `Start Cooking` button throws a "coming soon" alert.
- Passive recipe browsing currently allows step/ingredient check-offs, collapsing the distinction between "reading" and "doing" and diluting the value of cooking mode.
- Recommend promoting cooking mode to an immersive, full-screen experience launched from a primary CTA on every recipe surface (feed detail, saved recipes, shared links). This keeps the bottom-navigation focused on discovery/creation while giving cooking the respect of a dedicated screen.
- Introduce a lightweight session store that persists progress, supports offline continuity, and exposes telemetry for completion, drop-off, and task time.

---

## Current Gaps & Risks
- **Access Fragmentation**: Only cookbook users can open the cooking sheet; everyone else sees an inert CTA.
- **Interaction Ambiguity**: Checkboxes in passive view mimic cooking mode but without state persistence or celebration, breaking the mental model.
- **Navigation Dead-Ends**: No clear path back to discovery when exiting cooking mode; success and completion signals are isolated to the sheet.
- **State Volatility**: Cooking progress is transient; app background/kill loses state.
- **Analytics Blind Spot**: No instrumentation differentiating recipe viewing from cooking engagement.

---

## Entry Pattern Evaluation (Tab vs Modal vs Full-Screen)

| Option | Pros | Cons | Fit Score |
|--------|------|------|-----------|
| **Bottom Tab** | Always visible, reinforces importance | Adds permanent nav weight for a contextual task, conflicts with exploration > execution mental model, harder to deep link a specific recipe | ⭐⭐☆☆☆ |
| **Modal Sheet** | Reuses existing `CookingStepperSheet`, fast to launch | Implicit context (sheet over detail) makes deep links awkward, gesture dismissal is easy to trigger accidentally, limited space for timers/toolbars | ⭐⭐⭐☆☆ |
| **Full-Screen Flow (Stack Route)** | Clear mode switch, supports orientation lock, allows rich tooling (timers, voice control), straightforward deep linking (`/recipe/[id]/cook`) | Requires routing refactor, needs explicit exit path | ⭐⭐⭐⭐⭐ |

**Recommendation**: Promote cooking mode to a dedicated full-screen route built on top of the `CookingStepperSheet` experience (reuse visuals, but render inside the screen). Launch via a primary `Start Cooking` button from every recipe context and through deep links. Reserve the bottom tab bar for global surfaces (Feed, Create, Cookbooks, Profile).

---

## Before & After Core Journey

```text
Current
Feed / Cookbook / Link
  → Recipe Detail (passive view with checkboxes)
    → "Start Cooking" (disabled alert)
      → No guided flow
```

```text
Proposed
Feed / Cookbook / Link
  → Recipe Detail (read-only, no checkboxes)
    → Primary CTA: Start Cooking
      → Cooking Session Screen (immersive)
        → Completion Celebration + summary
          → Option to rate / share / exit back to origin
```

Context transitions:
- Entering cooking mode pauses background scroll but keeps recipe context (title, hero image) in header.
- Exiting returns to prior stack screen with toast summarising progress.
- Deep links `/recipe/[id]?mode=cook` jump straight into the cooking session with a back button returning to the canonical detail screen.

---

## Interaction Design Specifications

- **Recipe Detail (Passive Mode)**
  - Display ingredients and steps without interactive checkboxes.
  - Provide quick actions: save, remix, share.
  - Primary CTA: `Start Cooking` (visible regardless of save status).
  - Secondary CTA: `Add to Cookbook` (if unsaved) to reinforce pre-cook prep.

- **Cooking Session Screen**
  - Immersive full-screen (status bar hidden, orientation lock to portrait + allow manual landscape toggle).
  - Sticky header: recipe title, step count, exit icon (with confirm dialog if progress exists).
  - Center column: step narrative, inline timers, voice-read toggle (future).
  - Footer: previous / next, mark complete, dynamic accent states; overlay button for ingredients.
  - Celebratory modal when all steps complete with share/save prompts and optional review prompt.

- **Error & Edge Handling**
  - Accidental entry: first-time tooltip + quick exit.
  - Interrupted session: persistent banner on recipe detail "Resume cooking (Step X)" when session exists.
  - Offline fallback: warn if timers or streaming instructions may not sync but allow continuation with cached data.

- **Accessibility**
  - Large tap targets (>48px), haptic confirmation, voiceOver labels for step controls.
  - Offer text scaling with reflow: avoid truncation in step body.
  - High-contrast focus state using brand focus color `#004A09`.

---

## Navigation & Information Architecture

- Add `app/recipe/[id]/cook.tsx` as a stack route; push it from any recipe surface (`router.push('/recipe/${id}/cook')`).
- Ensure the navigation stack hides the tab bar in cook mode to prevent accidental tab switching.
- Maintain origin context via `navigationState.referrer` to drive "Done" routing.
- Deep links: update link resolver to support `forked://recipe/:id/cook` and `https://forked.app/recipe/:id?mode=cook`.
- Back navigation:
  - If launched from detail: `router.back()`.
  - If launched from external link: return to detail screen fallback to feed.
  - Confirm dialog if progress > 0% and not all steps complete.

---

## Technical Architecture Plan

- **State Management**
  - Create `cookingSessionStore` (Zustand) storing `recipeId`, `currentStep`, `completedSteps`, `startedAt`, `origin`.
  - Persist to async storage for crash/background resilience (`zustand/persist`).
  - Expose selectors `useCookingSession(recipeId)` to resume from detail screens.

- **Data Loading**
  - Reuse `useRecipeDetail` hook but allow `CookScreen` to accept pre-fetched recipe payload via params to avoid duplicate fetches when launched from detail.
  - Cache ingredient/step text as part of the session to stay robust offline.

- **UI Composition**
  - Promote `CookingStepperSheet` logic into shared hook/components: extract `useCookingStepper` for progress, timers.
  - Render current stepper UI inside the cook screen body (no modal) to benefit from full real estate. Keep sheet variant for cookbook quick access if desired.

- **Persistence & Sync**
  - Save completion events to Supabase `recipe_sessions` table (new) with fields: `user_id`, `recipe_id`, `completed_steps`, `duration`, `completed_at`.
  - On resume, merge persisted session if IDs match.
  - If user logs out, clear local sessions.

- **Performance**
  - Preload cook assets (images, fonts) when entering recipe detail.
  - Defer heavy animations until screen transition completes.
  - Lazy-load optional features (voice, timers) using dynamic imports.

- **Offline Considerations**
  - Use cached recipe data; warn when lacking; keep timers local.
  - Queue analytics events to send when connectivity returns.

---

## Migration Strategy

1. **Decouple Checkboxes**  
   - Remove ingredient/step toggles from passive recipe detail and replace with read-only list + callout "Track progress in cooking mode."

2. **Route & Store Scaffolding**  
   - Create `/recipe/[id]/cook` screen skeleton with navigation + session store hooked up.

3. **Refactor Stepper**  
   - Lift core logic from `CookingStepperSheet` into a shared hook and reuse visuals in the new screen. Keep sheet variant for cookbook quick launch if needed.

4. **State Persistence & Resume UX**  
   - Implement session persistence, resume banner, and exit confirmation.

5. **Instrumentation & Analytics**  
   - Add analytics hooks at session start, step change, completion, exit.

6. **Gradual Rollout**  
   - Behind feature flag; A/B test old vs new (see below).
   - Provide fallback path to sheet if screen unstable.

7. **Marketing & Education**  
   - Update onboarding, release notes, and in-app tips highlighting cooking mode.

---

## Success Metrics & Analytics Plan

- **Activation**
  - `% of recipe detail views that tap Start Cooking`
  - Time from recipe open → cooking start (median)

- **Engagement**
  - Step completion funnel (drop-off per step)
  - Average session duration & steps per session
  - Resume rate for interrupted sessions

- **Outcome**
  - Recipe completion rate (sessions reaching final step)
  - Post-cook actions: rating, sharing, commenting, remixing
  - Cookbook saves after cooking

- **Product Signals**
  - User satisfaction (CSAT/NPS targeted question: "How helpful was cooking mode?")
  - Support tickets related to cooking mode confusion

- **Experimentation**
  - A/B scenarios: existing sheet vs full-screen; CTA placement variants; resume banner copy.
  - Success threshold: +15% recipe completion rate, +10% cookbook saves, no negative impact on feed engagement.

---

## Open Questions & Next Steps
- Determine need for voice guidance and hands-free controls in MVP vs follow-up.
- Decide on offline-first requirements (background audio cues, local timer notifications).
- Align launch timing with upcoming feature roadmap (e.g., meal planner) to avoid navigation churn.

> Deliver this doc to design/eng/product triad, align on scoping, then spin up implementation tickets referencing sections above.

