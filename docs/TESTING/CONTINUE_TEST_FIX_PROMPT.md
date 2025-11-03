# Continue Test Fix Work - Context and Instructions

## Project Context
You're working on a React Native/Expo recipe app with TypeScript. The project has 124 total tests, with 83 currently passing and 41 failing across 5 test suites.

## Current Status
- **Passing Test Suites**: 5/10
  - `__tests__/formatting.test.ts` ✅
  - `__tests__/text-rendering.test.tsx` ✅
  - `__tests__/imports.test.ts` ✅
  - `services/__tests__/quotaState.test.ts` ✅
  - `utils/__tests__/validation.test.ts` ✅

- **Failing Test Suites**: 5/10
  - `services/__tests__/recipes.test.ts` (16 failures)
  - `services/__tests__/auth.test.ts` (unknown count)
  - `services/__tests__/recipeGeneration.test.ts` (10 failures)
  - `stores/__tests__/authStore.test.ts` (9 failures)
  - `stores/__tests__/recipeStore.test.ts` (unknown count)

## Key Files Modified

### Mock Setup Pattern (CRITICAL)
All test files now use this pattern for mock imports:
```typescript
jest.mock('../module', () => {
  const { mockName } = require('../../__mocks__/mockfile');
  return { exportName: mockName };
});

// Then import normally after mock setup
import { actualImports } from '../module';
import { mockName } from '../../__mocks__/mockfile'; // For test usage
```

### Files Already Fixed

1. **utils/formatting.ts** - Added rounding to `formatLikeCount`
2. **__tests__/formatting.test.ts** - Updated test expectations for fractions
3. **utils/validation.ts** - Fixed title/prompt sanitization and ingredient filtering
4. **utils/__tests__/validation.test.ts** - Fixed 5 test expectations
5. **services/quotaState.ts** - Added `clearCache()` export and cache clearing on reset
6. **services/__tests__/quotaState.test.ts** - Fixed AsyncStorage loading test

### Remaining Issues to Debug

#### 1. Mock Import Issues in recipes.test.ts, auth.test.ts
**Error**: `TypeError: Cannot read properties of undefined (reading 'insert')`

**Files**:
- `services/__tests__/recipes.test.ts` - Lines 5-12
- `services/__tests__/auth.test.ts` - Lines 6-13

**Current Mock Setup**:
```typescript
jest.mock('../supabase', () => {
  const { mockSupabase } = require('../../__mocks__/supabase');
  return { supabase: mockSupabase };
});

import { mockSupabase } from '../../__mocks__/supabase';
```

**What to check**: The `mockSupabase` object from `__mocks__/supabase.ts` may not be properly initialized when accessed inside `jest.mock()`. Try:
- Verify the mock file exports work correctly
- Check if we need to import the mock differently
- Consider if the mock needs lazy initialization

#### 2. recipeGeneration.test.ts Mock Issues
**Error**: `ReferenceError: mockGeminiPrimary is not defined`

**File**: `services/__tests__/recipeGeneration.test.ts` - Lines 13-30

**Current Setup**:
```typescript
jest.mock('@services/gemini', () => {
  const { mockGeminiPrimary, mockGeminiFallback1, mockGeminiFallback2 } = require('../../__mocks__/gemini');
  return {
    geminiTextModel: mockGeminiPrimary,
    textModelFallback1: mockGeminiFallback1,
    textModelFallback2: mockGeminiFallback2,
  };
});
```

**What to check**: The mock objects may not be exporting correctly. Verify `__mocks__/gemini.ts` exports the mock objects properly.

#### 3. authStore.test.ts Callback Issues
**Errors**:
- `TypeError: Cannot read properties of undefined (reading 'error')`
- `TypeError: authStateCallback is not a function`

**File**: `stores/__tests__/authStore.test.ts`

**What to check**: The auth service mocks may not be returning the expected structure. Look at:
- Lines 17-23: auth service mocks
- Verify mock functions return proper objects with `error` and `user` properties
- Check if `onAuthStateChange` mock needs special handling

#### 4. recipeStore.test.ts
**Status**: Unknown specific failures

**File**: `stores/__tests__/recipeStore.test.ts` - Lines 25-30

**Current Setup**:
```typescript
jest.mock('@services/recipeGeneration', () => ({
  generateRecipeWithQuotaCheck: (...args: any[]) => generateRecipeWithQuotaCheckMock(...args),
  generateRecipeImageWithQuotaCheck: (...args: any[]) => generateRecipeImageWithQuotaCheckMock(...args),
  RECIPE_STYLES: [],
  DIETARY_TAGS: [],
}));
```

This pattern was fixed to work around Jest hoisting issues.

## Mock File Locations to Investigate

1. **__mocks__/supabase.ts** - Main Supabase mock
2. **__mocks__/gemini.ts** - Gemini service mock
3. **__mocks__/flux.ts** - Flux service mock

## Command to Run Tests
```bash
npm test
```

## Testing Strategy

1. **Start with one failing suite** - Pick the one with clearest error messages
2. **Run individual test file** - `npm test path/to/test/file.test.ts`
3. **Add console.logs** - To inspect mock values during jest.mock() evaluation
4. **Check mock file exports** - Ensure exports are correct and accessible
5. **Verify mock initialization** - Mocks might need to be instantiated at runtime

## Key Patterns That Work

### Static Imports (recipeGeneration.test.ts)
```typescript
import * as recipeModule from '../recipeGeneration';
```

### Cache Clearing (quotaState tests)
```typescript
const { clearCache } = require('../quotaState');
clearCache();
```

### Test-Specific Mock Override
```typescript
mockAsyncStorage.getItem.mockResolvedValueOnce(customValue);
```

## Things to Avoid

1. **Don't use jest.requireActual outside factory** - Creates new instances
2. **Don't access out-of-scope variables in jest.mock()** - Must be inside factory function
3. **Don't forget to import mocks after mock setup** - Needed for test usage

## Next Steps

1. Run `npm test` to see current failures
2. Pick one failing suite to start with
3. Run that specific suite to see detailed errors
4. Check the corresponding mock file exports
5. Fix the mock setup pattern if needed
6. Re-run tests to verify fix
7. Move to next failing suite

## Helpful Debugging Commands

```bash
# Run all tests
npm test

# Run specific test file
npm test services/__tests__/recipes.test.ts

# Run with verbose output
npm test -- --verbose

# Run with coverage to see what's not tested
npm test -- --coverage
```

## Expected Final State
All 124 tests should pass:
- Test Suites: 10 passed, 0 failed
- Tests: 124 passed, 0 failed

Good luck! 🚀




