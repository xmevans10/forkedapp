# Comprehensive Context: Remaining Test Failures

## Project Overview

This is a React Native/Expo 54 TypeScript recipe app with comprehensive test coverage. The project uses:
- **Jest** with `jest-expo` preset
- **Expo 54 "Winter" architecture** (ESM-based module system)
- **TypeScript** throughout
- **Zustand** for state management
- **Supabase** for backend services
- Path aliases (`@services`, `@stores`, `@components`, etc.)

## Current Test Status

- **Test Suites**: 4 failed, 1 skipped, 13 passed (17 of 18 total)
- **Tests**: 15 failed, 1 skipped, 115 passed (131 total)

## Already Fixed Issues

### ✅ Fixed: `stores/__tests__/recipeStore.test.ts`
**Problem**: Jest hoisting issue - mock functions not accessible in factory
**Solution**: Wrapped mock functions in arrow functions inside jest.mock factory
```typescript
jest.mock('@services/recipeGeneration', () => ({
  generateRecipeWithQuotaCheck: (...args: any[]) => mockGenerateRecipeWithQuotaCheck(...args),
  generateRecipeImageWithQuotaCheck: (...args: any[]) => mockGenerateRecipeImageWithQuotaCheck(...args),
}));
```

### ✅ Fixed: Module Load-Time Errors
**Problems**: 
- `gemini.ts` throws at module load if `GEMINI_API_KEY` missing
- `flux.ts` imports `supabase.ts` which requires env vars
**Solutions**: 
- Mock dependencies that execute at module load BEFORE importing dependent modules
- Added mocks for `gemini.ts`, `flux.ts`, `quotaState.ts`, `GEMINI_QUOTA` config

### ✅ Fixed: Relative Path Resolution
**Problem**: `jest.mock('./supabase')` from `services/__tests__/` couldn't resolve
**Solution**: Changed to `jest.mock('../supabase')` (correct relative path)

---

## Remaining Test Failures (4 Test Suites)

---

## FAILURE 1: `services/__tests__/recipeGeneration.test.ts`

### Status
- **Suite loads**: ✅ Yes (root cause fixed)
- **Tests passing**: 1/3 (33%)
- **Tests failing**: 2/3

### Test Structure
```typescript
// Mocks at top (BEFORE imports)
jest.mock('../gemini', () => { /* ... */ });
jest.mock('../flux', () => { /* ... */ });
jest.mock('../billing', () => { /* ... */ });
jest.mock('@utils/telemetry', () => { /* ... */ });
jest.mock('@constants/config', () => { /* ... */ });
jest.mock('../quotaState', () => { /* ... */ });

import * as recipeGeneration from '../recipeGeneration';
```

### Failure 1.1: `generateRecipeWithQuotaCheck › logs usage when generation succeeds`

**Error**:
```
Recipe generation is temporarily unavailable. Please try again later.
at services/recipeGeneration.ts:239:17
```

**Root Cause**: The mocked `geminiTextModel.generateContent` is being called, but it's not returning the expected response structure, causing all fallback models to fail and hitting the final error throw.

**Code Path**:
1. `generateRecipeWithQuotaCheck` calls `generateRecipe`
2. `generateRecipe` loops through models: `geminiTextModel`, `textModelFallback1`, `textModelFallback2`
3. Each model calls `generateContent(fullPrompt)` 
4. Should return `{ response: { text: () => Promise<string> } }`
5. Then calls `response.text()` which should return JSON string
6. Parses JSON to get recipe
7. If all models fail, throws "Recipe generation is temporarily unavailable"

**Current Mock Setup**:
```typescript
jest.mock('../gemini', () => {
  const mockResponse = {
    text: jest.fn(() => Promise.resolve(JSON.stringify({
      title: 'Test Dish',
      // ... recipe data
    }))),
  };

  return {
    geminiTextModel: {
      generateContent: jest.fn(() => Promise.resolve({ response: mockResponse })),
    },
    textModelFallback1: {
      generateContent: jest.fn(() => Promise.resolve({ response: mockResponse })),
    },
    textModelFallback2: {
      generateContent: jest.fn(() => Promise.resolve({ response: mockResponse })),
    },
  };
});
```

**Issue**: The mock response structure might not match what Gemini SDK actually returns, OR `jest.restoreAllMocks()` in `beforeEach` is restoring the mocks incorrectly.

**Test Code**:
```typescript
it('logs usage when generation succeeds', async () => {
  (billing.calculateRecipeCost as jest.Mock).mockReturnValue(0.01);
  (billing.logUsage as jest.Mock).mockResolvedValue({ error: null });

  jest.spyOn(recipeGeneration, 'generateRecipe').mockResolvedValue(sampleRecipe as any);

  const result = await recipeGeneration.generateRecipeWithQuotaCheck('user-1', options);
  // ...
});
```

**Note**: The test also spies on `recipeGeneration.generateRecipe`, but the actual code path goes through `generateRecipeWithQuotaCheck` → `generateRecipe`, so the spy should work. However, the error suggests `generateRecipe` is actually being called (not using the spy return value).

### Failure 1.2: `generateRecipeImageWithQuotaCheck › logs image generation billing exactly once on success`

**Error**:
```
expect(jest.fn()).toHaveBeenCalledWith(...expected)
Expected: "user-1", "flux-pro-1.1", {}, 0.04
Number of calls: 0
at telemetry.logImageCost
```

**Root Cause**: `logImageCost` is never called, which means the success path isn't being hit OR the telemetry mock isn't set up correctly.

**Code Path**:
1. `generateRecipeImageWithQuotaCheck` calls `generateRecipeImageWithFlux`
2. `generateRecipeImageWithFlux` checks quota, calls `generateFluxRecipeImage` (flux service)
3. If successful, returns `{ success: true, imageUrl: '...' }`
4. Back in `generateRecipeImageWithQuotaCheck`, if `result.success && userId`:
   - Calls `logUsage` (billing)
   - Calls `logImageCost` (telemetry) ← **This isn't being called**

**Current Mock Setup**:
```typescript
jest.mock('@utils/telemetry', () => ({
  logGeminiRequest: jest.fn(),
  logQuotaFailure: jest.fn(),
  logRecipeGeneration: jest.fn(),
  logRecipeCost: jest.fn(),
  logQuotaLimitHit: jest.fn(),
  logImageCost: jest.fn(),
  logImageGeneration: jest.fn(),
  logImageGenerationSkipped: jest.fn(),
}));

jest.mock('../flux', () => ({
  generateRecipeImage: jest.fn().mockResolvedValue({
    success: true,
    imageUrl: 'https://supabase.example.com/image.jpg',
  }),
}));
```

**Test Code**:
```typescript
it('logs image generation billing exactly once on success', async () => {
  const mockImageUrl = 'https://supabase.example.com/image.jpg';
  
  (billing.calculateImageCost as jest.Mock).mockReturnValue(0.04);
  (billing.logUsage as jest.Mock).mockResolvedValue({ error: null });

  // Mock flux.generateRecipeImage to return success
  const fluxModule = require('../flux');
  (fluxModule.generateRecipeImage as jest.Mock).mockResolvedValueOnce({
    success: true,
    imageUrl: mockImageUrl,
  });

  const result = await recipeGeneration.generateRecipeImageWithQuotaCheck(
    'user-1',
    sampleRecipe as any
  );
  // ...
});
```

**Issue**: The flux mock is set up both globally and per-test. The `mockResolvedValueOnce` might be getting reset by `jest.clearAllMocks()` or `jest.restoreAllMocks()` in `beforeEach`. Also need to verify the actual code is calling `logImageCost` correctly.

**Key Files**:
- `services/recipeGeneration.ts` (lines 483-519, specifically 508 where `logImageCost` should be called)
- `services/__tests__/recipeGeneration.test.ts`

---

## FAILURE 2: `services/__tests__/pushNotifications.test.ts`

### Status
- **Suite loads**: ✅ Yes (root cause fixed)
- **Tests passing**: 0/13 (0%)
- **Tests failing**: 13/13

### All Failures Share Same Error

**Error** (all 13 tests):
```
TypeError: A dynamic import callback was invoked without --experimental-vm-modules
at await import('../pushNotifications')
```

**Root Cause**: Jest doesn't support dynamic `import()` statements in test files without special configuration. The test file uses `await import('../pushNotifications')` inside each test to get fresh module instances.

### Test Pattern Being Used
```typescript
describe('requestNotificationPermissions', () => {
  it('should return denied when push notifications are disabled', async () => {
    (FEATURES as any).ENABLE_PUSH_NOTIFICATIONS = false;
    
    const { requestNotificationPermissions } = await import('../pushNotifications');
    const result = await requestNotificationPermissions();
    // ...
  });
});
```

### Why Dynamic Imports?
The tests use dynamic imports to get fresh module instances after modifying `FEATURES.ENABLE_PUSH_NOTIFICATIONS`, which is imported at module load time.

### Solutions to Consider

**Option 1**: Use static imports and reset module mocks
```typescript
import { requestNotificationPermissions } from '../pushNotifications';

it('should...', async () => {
  jest.resetModules(); // Reset module cache
  jest.doMock('@constants/config', () => ({
    FEATURES: { ENABLE_PUSH_NOTIFICATIONS: false },
  }));
  const mod = await import('../pushNotifications');
  // ...
});
```

**Option 2**: Configure Jest to support dynamic imports
- Add to `jest.config.js`: Enable ESM support or configure `experimental-vm-modules`
- May require `NODE_OPTIONS=--experimental-vm-modules`

**Option 3**: Refactor tests to use static imports
- Import once at top
- Mock `FEATURES` per test using `jest.spyOn` or manual override
- Clear mocks between tests

### Current Mock Setup
```typescript
// Mocks at top
jest.mock('expo-notifications', () => ({ /* ... */ }));
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
jest.mock('../supabase', () => ({ /* ... */ }));
jest.mock('@constants/config', () => ({
  FEATURES: { ENABLE_PUSH_NOTIFICATIONS: true },
}));
jest.mock('@utils/telemetry', () => ({ /* ... */ }));

// Static imports
import { supabase } from '../supabase';
import { FEATURES } from '@constants/config';
```

**Note**: `FEATURES` is imported statically, but tests try to override it with `(FEATURES as any).ENABLE_PUSH_NOTIFICATIONS = false`, then dynamically import to get fresh module. This won't work because the static import already captured the value.

### Key Files
- `services/pushNotifications.ts`
- `services/__tests__/pushNotifications.test.ts`
- `jest.config.js` (may need ESM/dynamic import support)

---

## FAILURE 3: `stores/__tests__/authStore.test.ts`

### Status
- **Suite loads**: ❌ No (module resolution error)
- **Tests**: Cannot run

### Error
```
Cannot find module '../../services/entitlements' from 'stores/__tests__/authStore.test.ts'
at jest.mock('@services/entitlements', () => ({
```

**Root Cause**: The test mocks `@services/entitlements`, but this module doesn't exist. The `validateSchemaHealth` function is actually exported from `services/supabase.ts`, not from a separate `entitlements` service.

### Current Mock
```typescript
jest.mock('@services/entitlements', () => ({
  validateSchemaHealth: jest.fn(),
}));
```

### Actual Export Location
```typescript
// services/supabase.ts
export const validateSchemaHealth = async (): Promise<SchemaHealthResult> => {
  // ...
};
```

### Where It's Used
```typescript
// stores/authStore.ts
import { validateSchemaHealth } from '@services/supabase'; // or similar
```

### Solution
1. Check where `authStore.ts` actually imports `validateSchemaHealth` from
2. Either:
   - Create `services/entitlements.ts` that re-exports from `supabase.ts`
   - Change mock to `@services/supabase` and mock `validateSchemaHealth`
   - Create `__mocks__/entitlements.ts` if the import path should be `@services/entitlements`

### Mock File Exists
There IS a mock file at `__mocks__/entitlements.ts`:
```typescript
export const validateSchemaHealth = jest.fn().mockResolvedValue({
  healthy: true,
  warnings: [],
});
```

But Jest can't find the module to mock because `services/entitlements.ts` doesn't exist.

### Key Files
- `stores/authStore.ts` (check import statement)
- `services/supabase.ts` (where `validateSchemaHealth` is exported)
- `stores/__tests__/authStore.test.ts`
- `__mocks__/entitlements.ts` (exists but module doesn't)

---

## FAILURE 4: `services/__tests__/auth.test.ts`

### Status
- **Suite loads**: ❌ No (native module error)
- **Tests**: Cannot run

### Error
```
Invariant Violation: TurboModuleRegistry.getEnforcing(...): 'RNGoogleSignin' could not be found.
Verify that a module by this name is registered in the native binary.

at import { GoogleSignin } from '@react-native-google-signin/google-signin';
at services/auth.ts:8:1
```

**Root Cause**: `@react-native-google-signin/google-signin` is a native module that requires the native binary to be built. In Jest's Node.js test environment, native modules aren't available.

### Where It's Imported
```typescript
// services/auth.ts
import { GoogleSignin } from '@react-native-google-signin/google-signin';
```

This import happens at module load time, so the module must be mocked BEFORE `auth.ts` is imported.

### Current Test Setup
```typescript
// Mock the auth service dependencies - must be before imports
jest.mock('../supabase', () => {
  const { mockSupabase } = require('../../__mocks__/supabase');
  return { supabase: mockSupabase };
});

import { signUp, signIn, signOut, signInWithGoogle, signInWithApple, getCurrentUser } from '../auth';
```

**Issue**: `@react-native-google-signin/google-signin` is not mocked, so when `auth.ts` imports it, Jest tries to load the native module and fails.

### Solution
Add mock for `@react-native-google-signin/google-signin` BEFORE importing from `auth.ts`:

```typescript
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(),
    signIn: jest.fn(),
    hasPlayServices: jest.fn().mockResolvedValue(true),
    // ... other methods used in auth.ts
  },
}));
```

### Key Files
- `services/auth.ts` (check what methods from GoogleSignin are used)
- `services/__tests__/auth.test.ts`
- Check if Apple Sign In also needs mocking

---

## Key Patterns That Work

### 1. Mock Ordering (CRITICAL)
```typescript
// 1. Mocks FIRST (before any imports)
jest.mock('../dependency', () => ({ /* ... */ }));

// 2. Imports AFTER mocks
import { something } from '../module';
```

### 2. Jest Hoisting
Variables defined outside `jest.mock()` factory aren't accessible. Use arrow functions:
```typescript
const mockFn = jest.fn();
jest.mock('../module', () => ({
  exportedFn: (...args: any[]) => mockFn(...args),
}));
```

### 3. Module Load-Time Execution
If a module executes code at load time (checks env vars, throws errors, etc.), mock it BEFORE importing anything that depends on it:
```typescript
jest.mock('../gemini', () => ({ /* ... */ }));
jest.mock('../flux', () => ({ /* ... */ }));
import { something } from '../recipeGeneration'; // Depends on gemini & flux
```

### 4. Relative Path Resolution
From `services/__tests__/test.ts`:
- `./module` → `services/__tests__/module.ts` ❌ (doesn't exist)
- `../module` → `services/module.ts` ✅

### 5. Path Aliases
`@services/module` resolves via `jest.config.js` moduleNameMapper to `services/module.ts`.

---

## File Structure Reference

```
/Users/xanderevans/forkedapp2/
├── services/
│   ├── __tests__/
│   │   ├── recipeGeneration.test.ts  ❌ 2 failures
│   │   ├── pushNotifications.test.ts ❌ 13 failures
│   │   ├── auth.test.ts              ❌ suite doesn't load
│   │   └── authStore.test.ts         ❌ suite doesn't load
│   ├── auth.ts
│   ├── gemini.ts
│   ├── flux.ts
│   ├── recipeGeneration.ts
│   ├── pushNotifications.ts
│   └── supabase.ts (exports validateSchemaHealth)
├── stores/
│   ├── __tests__/
│   │   └── authStore.test.ts
│   └── authStore.ts
├── __mocks__/
│   ├── supabase.ts
│   └── entitlements.ts (exists but module doesn't)
├── jest.config.js
└── jest.setup.ts
```

---

## Jest Configuration Context

**Key Settings**:
- `preset: 'jest-expo'`
- `testEnvironment: 'node'`
- `extensionsToTreatAsEsm: ['.ts', '.tsx']` (for ESM support)
- `moduleNameMapper` with path aliases
- `transformIgnorePatterns` for Expo 54 Winter architecture

**Note**: Dynamic imports (`await import()`) may need additional configuration.

---

## Action Items Summary

1. **recipeGeneration.test.ts**: Fix gemini mock response structure and flux mock setup/reset
2. **pushNotifications.test.ts**: Replace dynamic imports with static imports or configure Jest for dynamic imports
3. **authStore.test.ts**: Fix `@services/entitlements` mock - either create module or change import path
4. **auth.test.ts**: Add mock for `@react-native-google-signin/google-signin` before importing `auth.ts`

---

## Additional Context Files

- `jest.config.js` - Full Jest configuration
- `jest.setup.ts` - Global test setup and mocks
- `./CONTINUE_TEST_FIX_PROMPT.md` - Previous test fix work documentation
- `./JEST_EXPO54_FIX.md` - Expo 54 Winter architecture fixes



