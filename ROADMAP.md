# Project Roadmap & Implementation Story

## The Story So Far

### Phase 1: Foundation & Core Features
The application was built as a React Native (Expo) app for recipe management and generation. Key features included:
-   **Recipe Creation**: AI-powered recipe generation using Gemini and Flux.
-   **Social Features**: User profiles, following, and a basic feed.
-   **Cookbook**: Local storage for saving recipes.

### Phase 2: Security Hardening & Architecture (Completed)
We successfully migrated sensitive operations from the client to the server to improve security and control.
-   **Edge Function Migration**: All client-side AI generation (Gemini/Flux) was moved to Supabase Edge Functions (`ai-generate-text`, `ai-generate-image`).
-   **Quota Management**: Implemented authoritative server-side quota checks via RPC (`check_and_consume_usage`), removing client-side AsyncStorage tracking.
-   **Error Handling**: Standardized error propagation (402 Payment Required, 429 Rate Limited) from Edge Functions to the UI.
-   **Subscription Validation**: Enforced entitlement checks within Edge Functions.

### Phase 3: Lightweight "For You" Feed (Completed)
Replaced the simple recency-based feed with a **pragmatic personalized recommendation system**.
-   **Algorithm**: Single-pass scoring with user interest tracking, time-of-day meal biasing, recency weighting, and creator diversity.
-   **User Interests**: Tracks preferences from likes, saves, and cooking sessions (no new tables needed).
-   **Time-of-Day**: Boosts breakfast recipes in morning, lunch at midday, dinner in evening.
-   **Status**: ✅ **Live and enabled by default** as of November 2025.

### Recent Fixes & Improvements
-   **Quota RPC Fix**: Resolved a variable scope issue in `check_and_consume_usage` that was causing 500 errors.
-   **UI Refinements**: Ongoing improvements to button styling, animations, and onboarding flow.
-   **Bug Fixes**: Addressed issues with avatar rendering, recipe fetching, and cooking history display.
-   **FYP Simplification**: Removed complex unused multi-stage pipeline, replaced with lightweight pragmatic algorithm.

---

## Current Status
-   **Version**: 1.1 (Lightweight FYP Live)
-   **Stability**: Core flows functional; AI generation secure; FYP live in production.
-   **Focus**: Clearing critical technical debt and polishing UI for public release.

---

## Sprint MVP To Do

This list guides the immediate next steps to get the app ready for release.

### 1. Critical Technical Debt (Priority: **Critical** - Blocks Release)
-   [ ] **Fix Existing TypeScript Errors**: Resolve compilation errors in `cookbook.tsx`, `create.tsx`, `notifications.tsx`.
-   [x] **Cookbook Refactor**: ~~Refactor cookbook storage to use stable Recipe IDs instead of titles~~ (Already implemented via `recipe-store-v2` using `db_id`/`temp_id`).
-   [x] **Env Vars Documentation**: Publish `.env.example` documenting all required variables (app, scripts, functions).

### 2. Testing & Validation (Priority: **High**)
-   [ ] **FYP Verification**: Manual testing at different times of day to validate meal-type biasing.
-   [ ] **Core Flow Tests**: Add Jest tests for cookbook persistence, quota error paths, recipe generation failures.
-   [ ] **Smoke Testing**: Run full E2E tests (Sign-in → Create → Publish → Remix → Feed).

### 3. UI/UX Polish (Priority: **Medium**)
-   [x] **Deep Linking**: Implement deep link handlers for recipe details and user profiles.
-   [ ] **Profile Sharing**: Enhance sharing functionality (consider `react-native-share`).
-   [ ] **Component Refactor**: Break down large screens (`create.tsx`, `recipe/[id].tsx`) into smaller components.


### 4. Analytics & Monitoring (Priority: **Medium**)
-   [ ] **PostHog Integration**: Wire `logTelemetry` to PostHog for real-time user analytics.
-   [ ] **FYP Metrics**: Track feed engagement (time on feed, scroll depth, recipe clicks by time-of-day).
-   [ ] **Error Tracking**: Ensure Sentry captures FYP-related errors.

### 5. Launch Prep (Priority: **Low** - Post-MVP)
-   [ ] **Push Notifications**: Plan and implement permission requests (currently feature-flagged).
-   [ ] **Store Assets**: Finalize app store screenshots and descriptions.
-   [ ] **Beta Testing**: Recruit 10-20 beta testers for real-world feedback.

---

## Post-MVP Roadmap

### FYP Enhancements
-   **User Timezone Storage**: Store timezone in profile for more accurate meal-time matching.
-   **Explicit Meal Tags**: Add `meal_types` column if title-based inference isn't accurate enough.
-   **Weight Tuning**: Adjust scoring weights (40/30/20/10) based on engagement data.
-   **Collaborative Filtering**: "Users who liked X also liked Y" recommendations.

### Feature Ideas
-   **Recipe Collections**: Curated collections by theme (e.g., "Quick Weeknight Dinners").
-   **Grocery Lists**: Auto-generate shopping lists from saved recipes.
-   **Meal Planning**: Weekly meal planner with calendar view.
-   **Video Recipes**: Support for recipe videos alongside images.

