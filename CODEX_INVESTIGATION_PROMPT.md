# Comprehensive Investigation Prompt for Codex Agent

## Context
A React Native/Expo application test suite has **148 failing tests** out of 694 total tests (21.3% failure rate). The failures are concentrated in 4 main categories. You need to investigate and fix each category systematically.

## Test Environment
- **Framework**: Jest with `jest-expo` preset
- **React Native Version**: 0.81.5
- **Expo Version**: ~54.0.24
- **Test Runner**: Jest 29.7.0
- **Test Library**: @testing-library/react-native 12.4.0

## Critical Issues to Investigate

### Issue #1: Missing Hook Mock - `useDraftsData`

**Location**: `app/(tabs)/__tests__/cookbook.test.tsx`

**Problem**: 
All 25+ tests in this file fail with:
```
TypeError: (0 , _hooks.useDraftsData) is not a function
```

**Investigation Steps**:
1. Examine `app/(tabs)/cookbook.tsx` to understand how `useDraftsData` is used
2. Check `hooks/useDraftsData.ts` to understand the hook's interface and return values
3. Review `app/(tabs)/__tests__/cookbook.test.tsx` to see what's currently mocked
4. Compare with `hooks/index.ts` to ensure the export is correct

**Expected Fix**:
- Add `useDraftsData` to the `@hooks` mock in the test file
- Provide mock return values that match the hook's interface:
  ```typescript
  useDraftsData: jest.fn(() => ({
    drafts: [],
    isLoading: false,
    isLoadingMore: false,
    hasMore: false,
    loadDrafts: jest.fn(),
    loadMore: jest.fn(),
    refetch: jest.fn(),
  }))
  ```

**Files to Review**:
- `app/(tabs)/cookbook.tsx` (line 56)
- `hooks/useDraftsData.ts` (entire file)
- `app/(tabs)/__tests__/cookbook.test.tsx` (lines 50-53)
- `hooks/index.ts` (verify export)

---

### Issue #2: ProfileScreen Component Not Resolving

**Location**: `app/user/__tests__/[username].test.tsx`

**Problem**:
All 20+ tests fail with:
```
Element type is invalid: expected a string (for built-in components) or a class/function (for composite components) but got: undefined. You likely forgot to export your component from the file it's defined in, or you might have mixed up default and named imports.

Check the render method of `ProfileScreen`.
```

**Investigation Steps**:
1. Verify `ProfileScreen` is properly exported from `components/profile/ProfileScreen.tsx`
2. Check `components/profile/index.ts` exports `ProfileScreen` correctly
3. Review `app/user/[username].tsx` to see how it imports `ProfileScreen`
4. Examine `components/profile/ProfileScreen.tsx` dependencies:
   - Does it use `@shopify/flash-list`? (Check if mocked in `jest.setup.ts`)
   - Does it use `expo-image`? (Check if mocked)
   - Does it use `react-native-safe-area-context`? (Check if mocked)
   - Does it use any other native modules that need mocking?
5. Check if `ProfileScreen` requires context providers that aren't set up in tests
6. Review the test file's mock setup - are all dependencies mocked?

**Potential Causes**:
- Missing mock for `@components/profile` module
- Missing mocks for `ProfileScreen` dependencies (FlashList, expo-image, etc.)
- Missing context providers (ThemeContext, etc.)
- Module resolution issues in Jest

**Expected Fix**:
Either:
1. Mock `@components/profile` directly in the test file, OR
2. Ensure all `ProfileScreen` dependencies are properly mocked in `jest.setup.ts` or the test file
3. Add required context providers to test setup

**Files to Review**:
- `components/profile/ProfileScreen.tsx` (entire file - check all imports)
- `components/profile/index.ts` (verify export)
- `app/user/[username].tsx` (line 3 - import statement)
- `app/user/__tests__/[username].test.tsx` (mock setup)
- `jest.setup.ts` (check for missing mocks)

---

### Issue #3: Text Component Lowercase Default

**Location**: `components/profile/__tests__/CookingStatsCard.test.tsx`

**Problem**:
7 tests fail because they expect capitalized text ("Total Recipes", "Cooking Activity", "History", "Day Streak") but the component renders lowercase versions.

**Investigation Steps**:
1. Review `components/base/Text.tsx` to understand the `lowercase` prop behavior
2. Check `components/profile/CookingStatsCard.tsx` to see how `Text` is used
3. Determine the intended behavior:
   - Should these labels be capitalized? (Then pass `lowercase={false}`)
   - Or should the tests expect lowercase? (Then update test expectations)

**Root Cause**:
The `Text` component has `lowercase = true` as default, which lowercases all string children. The component renders:
- "Cooking Activity" → "cooking activity"
- "Total Recipes" → "total recipes"
- "Day Streak" → "day streak"
- "History" → "history"

**Expected Fix**:
**Option A** (Recommended if labels should be capitalized):
- Update `CookingStatsCard.tsx` to pass `lowercase={false}` to `Text` components that display labels:
  ```typescript
  <Text size="sm" weight="semibold" lowercase={false} style={{ color: colors.text }}>
    Cooking Activity
  </Text>
  ```

**Option B** (If lowercase is intentional):
- Update test expectations in `CookingStatsCard.test.tsx` to expect lowercase text

**Files to Review**:
- `components/base/Text.tsx` (lines 18-42 - lowercase prop logic)
- `components/profile/CookingStatsCard.tsx` (all `Text` usages)
- `components/profile/__tests__/CookingStatsCard.test.tsx` (all `getByText` calls)

---

### Issue #4: useRecipeCounts Hook Not Calculating Counts

**Location**: `hooks/__tests__/useRecipeCounts.test.ts`

**Problem**:
Multiple tests fail because counts are always 0 instead of expected values:
- Published count: Expected 3, Received 0
- Draft count: Expected 2, Received 0
- Total count: Expected 5, Received 0
- Refetch callback not being called

**Investigation Steps**:
1. Review `hooks/useRecipeCounts.ts` implementation
2. Check how the hook calls `getDraftRecipes` and `getPublishedRecipes`
3. Verify the hook processes the returned data correctly
4. Check if there are timing issues with async operations
5. Review the test file to see how mocks are set up
6. Verify the hook's dependency array and effect triggers

**Potential Causes**:
- Hook not calling fetch functions
- Hook not processing returned data
- State not updating after async operations
- Missing dependencies in useEffect
- Mock setup issues in tests

**Expected Fix**:
1. Ensure the hook properly calls `getDraftRecipes` and `getPublishedRecipes` on mount
2. Verify state updates happen after async operations complete
3. Ensure `refetch` callback triggers a new fetch
4. Check that counts are calculated from the fetched data correctly
5. Verify test mocks return data in the expected format

**Files to Review**:
- `hooks/useRecipeCounts.ts` (entire file)
- `hooks/__tests__/useRecipeCounts.test.ts` (mock setup and test expectations)
- `services/recipes.ts` (check `getDraftRecipes` and `getPublishedRecipes` signatures)

---

## Investigation Workflow

### Step 1: Set Up Investigation Environment
```bash
# Run tests to see current failures
npm test

# Run specific test file to isolate issues
npm test app/(tabs)/__tests__/cookbook.test.tsx
npm test app/user/__tests__/[username].test.tsx
npm test components/profile/__tests__/CookingStatsCard.test.tsx
npm test hooks/__tests__/useRecipeCounts.test.ts
```

### Step 2: Investigate Each Issue Systematically

For each issue:
1. **Read the source code** - Understand what the code is supposed to do
2. **Read the test code** - Understand what the test expects
3. **Identify the mismatch** - Find where expectations don't match reality
4. **Check dependencies** - Verify all mocks and dependencies are set up correctly
5. **Implement fix** - Make minimal changes to fix the issue
6. **Verify fix** - Run tests to confirm the fix works

### Step 3: Fix Priority Order

1. **First**: Fix `useDraftsData` mock (Issue #1) - Blocks 25+ tests
2. **Second**: Fix `ProfileScreen` resolution (Issue #2) - Blocks 20+ tests
3. **Third**: Fix text capitalization (Issue #3) - 7 tests, straightforward fix
4. **Fourth**: Fix `useRecipeCounts` hook (Issue #4) - Requires deeper investigation

### Step 4: Testing After Fixes

After each fix:
```bash
# Run the specific test file
npm test <test-file-path>

# Run all tests to ensure no regressions
npm test
```

## Key Files Reference

### Test Configuration
- `jest.config.js` - Jest configuration
- `jest.setup.ts` - Global test setup and mocks
- `package.json` - Test scripts and dependencies

### Source Files
- `app/(tabs)/cookbook.tsx` - Component using `useDraftsData`
- `app/user/[username].tsx` - Component using `ProfileScreen`
- `components/profile/CookingStatsCard.tsx` - Component with text issues
- `components/profile/ProfileScreen.tsx` - Component not resolving
- `components/base/Text.tsx` - Text component with lowercase default
- `hooks/useDraftsData.ts` - Hook missing from mocks
- `hooks/useRecipeCounts.ts` - Hook with calculation issues

### Test Files
- `app/(tabs)/__tests__/cookbook.test.tsx` - Tests for cookbook screen
- `app/user/__tests__/[username].test.tsx` - Tests for user profile page
- `components/profile/__tests__/CookingStatsCard.test.tsx` - Tests for stats card
- `hooks/__tests__/useRecipeCounts.test.ts` - Tests for counts hook

## Success Criteria

All fixes are successful when:
1. ✅ All tests in `app/(tabs)/__tests__/cookbook.test.tsx` pass
2. ✅ All tests in `app/user/__tests__/[username].test.tsx` pass
3. ✅ All tests in `components/profile/__tests__/CookingStatsCard.test.tsx` pass
4. ✅ All tests in `hooks/__tests__/useRecipeCounts.test.ts` pass
5. ✅ Running `npm test` shows 0 failing tests (or only unrelated failures)
6. ✅ No new test failures introduced

## Notes

- The codebase uses TypeScript - ensure all fixes maintain type safety
- The codebase follows React Native/Expo patterns - maintain consistency
- Some components may have dependencies on native modules that need mocking
- Always verify that fixes don't break existing passing tests
- Consider adding additional test cases if edge cases are discovered during investigation






