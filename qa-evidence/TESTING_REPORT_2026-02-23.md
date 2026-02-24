# Boot Up and Comprehensive Testing Report
**Date:** 2026-02-23  
**Plan:** Boot App Testing Plan

---

## Phase 1: Automated Test Suites

### 1.1 Jest Unit Tests
- **Result:** PASS
- **Summary:** 70 test suites, 783 tests passed
- **Time:** ~25s
- **Notes:** All unit tests passing

### 1.2 Smoke Tests
- **Result:** Partial (14 passed, 3 failed)
- **Summary:**
  - **Passed:** Supabase connection, database schema (users, recipes, user_entitlements, recipe_generations, metadata columns), RPCs (can_user_generate_recipe, get_user_current_usage), recipe services (get_recipe_feed, recipes query), edge functions URL
  - **Failed (optional):** SUPABASE_SERVICE_ROLE_KEY not set, GEMINI_API_KEY not set, check_and_consume_usage skipped (requires service key)
- **Report:** `qa-evidence/reports/smoke-test-1771890398829.json`

---

## Phase 2: Boot iOS Simulator

### Build and Install
- **Result:** SUCCESS
- **Details:** Native build succeeded. App installed on iPhone 15 Pro simulator (com.forkedapp.app)
- **Note:** Auto-open URL failed with LSApplicationWorkspaceErrorDomain 115. **Action:** Tap the Forked app icon manually in the simulator to launch.

### Metro
- Metro bundler running on http://localhost:8081
- First Expo process (expo start --ios) is active

---

## Phase 3: Manual Testing Checklist

Checklist created at: **qa-evidence/iOS_MANUAL_TEST_CHECKLIST.md**

Use while the app runs in the iOS Simulator. Key flows: app launch, auth, feed scroll, recipe detail, create recipe, cookbook, profile, navigation.

---

## Phase 4: Web + Browser MCP Testing

### Setup
- Installed `react-dom`, `react-native-web` (Expo SDK 54)
- Installed `@lottiefiles/dotlottie-react` (required by lottie-react-native web)
- Port 8081 was in use by Expo (from iOS run); web-specific bundle was not built in separate process

### Browser Testing
- **URL:** http://localhost:8081
- **Page title:** forked
- **Observation:** Page loads but renders black/blank screen. Possible causes: loading state, auth gate, or Metro serving native bundle rather than full web UI for browser.
- **Screenshot:** Captured to temp (page-2026-02-23T23-52-06-255Z.png)

### Recommendation
To fully validate web: run `npm run web` in a clean terminal (no other Expo process), wait for web bundle, then use Browser MCP at the reported URL (may differ from 8081 if port conflicts).

---

## Summary

| Phase | Status | Notes |
|-------|--------|-------|
| 1.1 Jest | ✅ Pass | 783 tests |
| 1.2 Smoke | ⚠️ Partial | Core services OK; optional env vars missing |
| 2 iOS Boot | ✅ Success | Build + install OK; launch via manual tap |
| 3 Manual | 📋 Ready | Checklist at iOS_MANUAL_TEST_CHECKLIST.md |
| 4 Web MCP | ⚠️ Partial | Deps installed; web at 8081 shows blank (needs dedicated web run) |
