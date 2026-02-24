# Test Suite Failure Analysis

## Summary
- **Total Test Suites**: 60 (30 failed, 30 passed)
- **Total Tests**: 694 (148 failed, 546 passed)
- **Failure Rate**: 21.3%

---

## Failure Categories

### 1. Missing Hook Mock: `useDraftsData` (Multiple Test Suites)

**Affected Test Files:**
- `app/(tabs)/__tests__/cookbook.test.tsx` (All 25+ tests failing)

**Error:**
```
TypeError: (0 , _hooks.useDraftsData) is not a function
```

**Root Cause:**
The `CookbookScreen` component (`app/(tabs)/cookbook.tsx`) imports and uses `useDraftsData` from `@hooks`:
```typescript
import { useDraftsData, useSavedData, useNotification } from '@hooks';
// ...
const { drafts, isLoading, loadMore, refetch } = useDraftsData(user?.id);
```

However, the test file (`app/(tabs)/__tests__/cookbook.test.tsx`) only mocks `useCookbookData` and `useNotification`:
```typescript
jest.mock('@hooks', () => ({
  useCookbookData: jest.fn(),
  useNotification: jest.fn(),
}));
```

The mock is missing `useDraftsData`, causing all tests that render `CookbookScreen` to fail.

**Fix Required:**
Add `useDraftsData` to the `@hooks` mock in the test file with appropriate return values.

---

### 2. Missing Component Export/Import: `ProfileScreen` (Multiple Test Suites)

**Affected Test Files:**
- `app/user/__tests__/[username].test.tsx` (All 20+ tests failing)

**Error:**
```
Element type is invalid: expected a string (for built-in components) or a class/function (for composite components) but got: undefined. You likely forgot to export your component from the file it's defined in, or you might have mixed up default and named imports.

Check the render method of `ProfileScreen`.
```

**Root Cause:**
The `UserProfilePage` component imports `ProfileScreen` from `@components/profile`:
```typescript
import { ProfileScreen } from '@components/profile';
```

The component exists and is exported correctly:
- `components/profile/ProfileScreen.tsx` exports: `export function ProfileScreen({...})`
- `components/profile/index.ts` exports: `export { ProfileScreen } from './ProfileScreen';`

However, the test file doesn't mock `@components/profile`, so when Jest tries to resolve the import, it may be failing due to:
1. Missing mocks for dependencies of `ProfileScreen` (e.g., `@shopify/flash-list`, `expo-image`, etc.)
2. Module resolution issues in the test environment
3. Missing context providers that `ProfileScreen` depends on

**Fix Required:**
1. Mock `@components/profile` in the test file, OR
2. Ensure all dependencies of `ProfileScreen` are properly mocked in `jest.setup.ts`, OR
3. Add proper mocks for all `ProfileScreen` dependencies in the test file

---

### 3. Text Component Lowercase Default (Multiple Test Suites)

**Affected Test Files:**
- `components/profile/__tests__/CookingStatsCard.test.tsx` (7 tests failing)

**Error:**
```
Unable to find an element with text: Total Recipes
Unable to find an element with text: Cooking Activity
Unable to find an element with text: History
Unable to find an element with text: Day Streak
```

**Root Cause:**
The `Text` component (`components/base/Text.tsx`) has `lowercase = true` as the default prop:
```typescript
export const Text = ({
  size = 'base',
  weight = 'regular',
  lowercase = true,  // <-- Default is true
  // ...
}: TextProps) => {
  const content = lowercase && typeof children === 'string' 
    ? children.toLowerCase() 
    : children;
  // ...
}
```

The `CookingStatsCard` component renders text like "Total Recipes", "Cooking Activity", "History", and "Day Streak", but the `Text` component lowercases them to "total recipes", "cooking activity", "history", and "day streak".

The tests expect the capitalized versions, but the component renders lowercase versions.

**Fix Required:**
Either:
1. Update `CookingStatsCard` to pass `lowercase={false}` to `Text` components that need capitalization, OR
2. Update the tests to expect lowercase text (e.g., "total recipes" instead of "Total Recipes")

---

### 4. Hook Implementation Issues: `useRecipeCounts` (Multiple Tests)

**Affected Test Files:**
- `hooks/__tests__/useRecipeCounts.test.ts` (Multiple tests failing)

**Errors:**
- `should calculate published count`: Expected 3, Received 0
- `should calculate draft count`: Expected 2, Received 0
- `should calculate total count`: Expected 5, Received 0
- `should maintain previous counts on error`: Expected 5, Received 0
- `should refetch when called`: Expected function to be called, but it wasn't

**Root Cause:**
The `useRecipeCounts` hook is not properly fetching or calculating counts. The tests mock `getDraftRecipes` and `getPublishedRecipes`, but the hook implementation may:
1. Not be calling these functions correctly
2. Not be processing the returned data correctly
3. Have timing issues with async operations
4. Have dependency issues preventing re-renders

**Fix Required:**
Review the `useRecipeCounts` hook implementation to ensure:
1. It properly calls `getDraftRecipes` and `getPublishedRecipes`
2. It correctly calculates counts from the returned data
3. It handles async operations with proper state updates
4. The `refetch` callback actually triggers a new fetch

---

## Detailed Failure Breakdown by Test File

### `app/(tabs)/__tests__/cookbook.test.tsx`
**Status**: All tests failing (25+ tests)
**Primary Issue**: Missing `useDraftsData` mock
**Tests Affected**:
- All "Recipe Composition" tests
- All "Loading States" tests
- All "Refresh Control" tests
- All "Remix Action" tests
- All "Recipe Counts" tests
- All "Notification Integration" tests

### `app/user/__tests__/[username].test.tsx`
**Status**: All tests failing (20+ tests)
**Primary Issue**: `ProfileScreen` component not resolving
**Tests Affected**:
- All "Section Navigation" tests
- All "Hook Order Consistency" tests
- All "Loading States" tests
- All "Other/Own User Profile" tests

### `components/profile/__tests__/CookingStatsCard.test.tsx`
**Status**: 7 tests failing
**Primary Issue**: Text component lowercases all text by default
**Tests Affected**:
- `renders all cooking stats correctly`
- `displays "Cooking Activity" header with icon`
- `displays "History" button`
- `calls onViewHistory when History button is pressed`
- `handles zero values correctly`
- `handles large numbers correctly`

### `hooks/__tests__/useRecipeCounts.test.ts`
**Status**: Multiple tests failing
**Primary Issue**: Hook not fetching/calculating counts correctly
**Tests Affected**:
- Count calculation tests (published, draft, total)
- Error handling tests
- Refetch callback tests

---

## Recommended Investigation Order

1. **High Priority - Blocking Multiple Suites:**
   - Fix `useDraftsData` mock in `app/(tabs)/__tests__/cookbook.test.tsx`
   - Fix `ProfileScreen` import/mock in `app/user/__tests__/[username].test.tsx`

2. **Medium Priority - Component Behavior:**
   - Fix `CookingStatsCard` text capitalization (either component or tests)
   - Fix `useRecipeCounts` hook implementation

3. **Low Priority - Edge Cases:**
   - Review any remaining individual test failures after above fixes

---

## Files Requiring Changes

1. `app/(tabs)/__tests__/cookbook.test.tsx` - Add `useDraftsData` to mock
2. `app/user/__tests__/[username].test.tsx` - Add `@components/profile` mock or fix dependencies
3. `components/profile/CookingStatsCard.tsx` - Add `lowercase={false}` to Text components OR
4. `components/profile/__tests__/CookingStatsCard.test.tsx` - Update expected text to lowercase
5. `hooks/useRecipeCounts.ts` - Review implementation for count calculation issues






