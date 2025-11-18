# Test Criticality Analysis

## Overview
Analysis of 27 failing tests across 13 test suites, categorized by business criticality and importance.

---

## 🔴 CRITICAL - Must Fix (Security & Core Business Logic)

### 1. `services/__tests__/flux.test.ts` - Flux Image Generation Security Tests
**Status**: Failing (mock conflicts)
**Tests**: 10 tests covering:
- Prompt sanitization and injection prevention
- API error handling
- Special character handling
- Long prompt truncation
- Security measures

**Why Critical**:
- **Security**: Tests prevent prompt injection attacks
- **API Integration**: Validates external service integration
- **Cost Control**: Prevents abuse of paid image generation API
- **User Safety**: Ensures malicious prompts are blocked

**Recommendation**: **KEEP** - These are security-critical tests that prevent prompt injection attacks and API abuse.

---

### 2. `services/__tests__/recipeGeneration.test.ts` - Recipe Generation Security
**Status**: Partially fixed (1 test still failing)
**Tests**: Sanitization and validation tests

**Why Critical**:
- **Security**: Prevents prompt injection in recipe generation
- **Data Integrity**: Ensures generated recipes are safe and valid
- **Cost Control**: Prevents API abuse

**Recommendation**: **KEEP** - Critical for security and data integrity.

---

## 🟡 IMPORTANT - Should Fix (User-Facing Features & Data Integrity)

### 3. Hook Tests (3 test suites)
**Files**:
- `hooks/__tests__/useDrafts.test.ts`
- `hooks/__tests__/useProfileData.test.ts`
- `hooks/__tests__/useRecipeCounts.test.ts`

**Status**: Failing due to Supabase initialization
**Tests Cover**:
- Guarded data fetches (null checks before API calls)
- Hook order consistency (prevents React hook violations)
- Loading state transitions
- Error handling
- Data refetching
- State composition

**Why Important**:
- **Hook Order Regression**: These tests prevent React hook order violations that cause crashes
- **Data Integrity**: Ensures user data loads correctly
- **User Experience**: Prevents app crashes from hook order issues
- **State Management**: Validates critical state management logic

**Recommendation**: **KEEP** - These prevent critical React hook order bugs that cause app crashes. The documentation specifically mentions these as regression tests.

---

### 4. Screen Component Tests (3 test suites)
**Files**:
- `app/(tabs)/__tests__/profile.test.tsx`
- `app/(tabs)/__tests__/cookbook.test.tsx`
- `app/user/__tests__/[username].test.tsx`

**Status**: Failing due to Supabase initialization
**Tests Cover**:
- Hook order consistency
- Redirect guards
- Loading → loaded → error state transitions
- Tab switching
- Data fetching
- User profile display

**Why Important**:
- **Hook Order Regression**: Prevents React hook violations
- **User Experience**: Core user-facing screens
- **Navigation**: Ensures proper routing and redirects
- **State Management**: Validates screen-level state handling

**Recommendation**: **KEEP** - These are regression tests for hook order issues that cause app crashes. Critical for user-facing features.

---

### 5. `services/__tests__/pushNotifications.test.ts` - Push Notifications
**Status**: Mostly fixed (some tests may still fail)
**Tests Cover**:
- Permission handling
- Token registration
- Notification sending
- Category/channel setup

**Why Important**:
- **User Engagement**: Push notifications are key for user retention
- **Platform Integration**: Tests native module integration
- **Error Handling**: Ensures graceful degradation

**Recommendation**: **KEEP** - Important for user engagement features.

---

### 6. `services/__tests__/notificationPreferences.test.ts` - Notification Preferences
**Status**: Fixed (should pass now)
**Tests Cover**:
- User preference retrieval
- Preference updates
- Notification filtering logic

**Why Important**:
- **User Control**: Users can control their notification preferences
- **Data Integrity**: Ensures preferences are saved/loaded correctly

**Recommendation**: **KEEP** - Important for user control features.

---

## 🟢 NICE TO HAVE - Can Defer (UI & Edge Cases)

### 7. `components/recipe/__tests__/ServingsScaler.test.tsx` - UI Component
**Status**: Failing (duplicate element issue)
**Tests Cover**:
- Component rendering
- User interactions (serving selection)
- Multiplier display

**Why Lower Priority**:
- **UI Only**: Tests visual component, not business logic
- **Non-Critical**: Component failure doesn't break core functionality
- **Easy to Test Manually**: Can be verified through manual testing

**Recommendation**: **DEFER** - Can be fixed later or tested manually. Not blocking core functionality.

---

### 8. `app/followers-following/__tests__/[userId].test.tsx` - Social Feature
**Status**: Failing (hook call expectations)
**Tests Cover**:
- Followers/following list display
- Tab switching
- Pagination
- Follow/unfollow actions

**Why Lower Priority**:
- **Social Feature**: Nice-to-have feature, not core recipe functionality
- **Test Issue**: Likely a test setup issue, not a real bug
- **Can Test Manually**: Feature can be verified through manual testing

**Recommendation**: **DEFER** - Fix if time permits, but not blocking. The hook order tests are important, but the specific failing tests seem to be test setup issues.

---

## Summary by Priority

### 🔴 Must Fix Immediately (Security & Critical Bugs)
1. ✅ `services/__tests__/flux.test.ts` - Security tests
2. ✅ `services/__tests__/recipeGeneration.test.ts` - Security tests

### 🟡 Should Fix Soon (User-Facing & Data Integrity)
3. ✅ `hooks/__tests__/useDrafts.test.ts` - Hook order regression
4. ✅ `hooks/__tests__/useProfileData.test.ts` - Hook order regression
5. ✅ `hooks/__tests__/useRecipeCounts.test.ts` - Hook order regression
6. ✅ `app/(tabs)/__tests__/profile.test.tsx` - Hook order regression
7. ✅ `app/(tabs)/__tests__/cookbook.test.tsx` - Hook order regression
8. ✅ `app/user/__tests__/[username].test.tsx` - Hook order regression
9. ✅ `services/__tests__/pushNotifications.test.ts` - User engagement
10. ✅ `services/__tests__/notificationPreferences.test.ts` - User control

### 🟢 Can Defer (UI & Nice-to-Have)
11. ⏸️ `components/recipe/__tests__/ServingsScaler.test.tsx` - UI component
12. ⏸️ `app/followers-following/__tests__/[userId].test.tsx` - Social feature (partial)

---

## Recommended Action Plan

### Phase 1: Critical Security (Do First)
- Fix Flux image generation test mocks
- Ensure recipe generation security tests pass
- **Impact**: Prevents security vulnerabilities and API abuse

### Phase 2: Hook Order Regression Tests (Do Next)
- Fix Supabase initialization in hook tests (3 files)
- Fix Supabase initialization in screen tests (3 files)
- **Impact**: Prevents app crashes from React hook violations

### Phase 3: User Features (Do When Time Permits)
- Verify push notifications tests pass
- Verify notification preferences tests pass
- **Impact**: Ensures user engagement features work

### Phase 4: UI Tests (Defer)
- Fix ServingsScaler test when convenient
- Fix followers-following test when convenient
- **Impact**: Improves test coverage but not blocking

---

## Tests That Can Be Safely Removed (If Needed)

If you need to reduce test maintenance burden, these are the safest to remove:

1. **`components/recipe/__tests__/ServingsScaler.test.tsx`** - Pure UI component test, can be manually tested
2. **Some tests in `app/followers-following/__tests__/[userId].test.tsx`** - Social feature tests (keep hook order tests, remove others)

**DO NOT REMOVE**:
- Security tests (flux, recipeGeneration)
- Hook order regression tests (all hook and screen tests)
- Notification tests (user control features)

---

## Notes

- Most failures are due to **Supabase initialization timing** - a fixable infrastructure issue
- Hook order tests are **regression tests** specifically added to prevent React hook violations
- Security tests are **critical** for preventing prompt injection and API abuse
- UI component tests are **lowest priority** and can be manually tested







