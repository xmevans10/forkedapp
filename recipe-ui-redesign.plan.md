# Recipe UI Redesign Implementation Plan

## Progress Update

✅ **PHASE 1 COMPLETE** - Foundation & Dependencies
- Dependencies installed (lottie-react-native, @shopify/flash-list, @shopify/react-native-skia)
- Design tokens created (`constants/recipeTokens.ts`)
- Formatting utilities created (`utils/formatting.ts`)
- Lottie animation placeholders prepared
- Jest mocks updated
- All exports updated

✅ **PHASE 2 COMPLETE** - Shared Components & Hooks
- Animation hooks created (`hooks/useRecipeAnimations.ts`)
- DifficultyDots component created and tested
- MetadataChip component created
- ServingsScaler component created and tested
- All components exported and linting clean

✅ **PHASE 3 COMPLETE** - RecipeCard Redesign
- Updated interface with new Difficulty type (1|2|3|4) and tagline
- Redesigned layout with 4:3 aspect ratio and image overlay controls
- Integrated DifficultyDots component
- Added fadeInUp entry animation with stagger
- Implemented press feedback animations
- Updated typography to match design tokens
- Added comprehensive accessibility labels
- Optimized image loading with expo-image cachePolicy

✅ **PHASE 4 COMPLETE** - RecipeModal Redesign
- Implemented parallax header with 16:9 aspect ratio and scale-on-overscroll
- Added sticky tab bar (becomes fixed after scrolling past header)
- Integrated ServingsScaler with real-time ingredient quantity multiplication
- Replaced checkboxes with Lottie animations in cookbook mode
- Added haptic feedback on all interactions
- All existing features preserved (comments, remix, validation)
- Files modified: `components/recipe/RecipeModal.tsx`, `utils/formatting.ts`

🚧 **PHASE 5 NEXT** - Cooking Stepper Mode & FlashList Integration

## Overview

Redesign RecipeModal and RecipeCard with precise layout specs, animations, servings scaler, and cooking stepper mode while maintaining existing functionality.

## Testing Strategy

### Testing Philosophy
- **Incremental testing**: Test after each phase completes
- **Regression prevention**: Run `npm test` before/after major changes
- **Manual verification**: Test on device after each development phase
- **Snapshot testing**: Capture UI states for visual regression
- **Integration testing**: Test component interactions as they're built

### Testing Infrastructure
- ✅ Jest is configured with `jest-expo` preset
- ✅ React Native Testing Library is installed
- ✅ Existing mocks for reanimated and haptics are in place
- ⚠️ Need to add: FlashList mocks, Lottie mocks
- ⚠️ Need to add: Component snapshot testing
- ⚠️ Need to create: Integration test patterns

### Test Execution Plan
1. **Before each phase**: Run `npm test` to ensure no regressions
2. **After dependencies**: Test imports don't break
3. **After each component**: Unit tests for component logic
4. **After each integration**: Manual device testing
5. **Final phase**: Full regression suite + accessibility audit

### Manual QA Checklist (Run after each phase)
- [ ] App launches without crashes
- [ ] No console errors in Metro bundler
- [ ] No warnings in React Native DevTools
- [ ] Existing features still work
- [ ] New features work as expected
- [ ] Visual layout matches design specs
- [ ] Animations are smooth (60fps)
- [ ] Haptics trigger appropriately
- [ ] Touch targets are >= 44x44
- [ ] Images load correctly (with retries)


## Phase 1: Foundation & Dependencies

### 1.1 Install Dependencies
**Testing:** After installation, verify imports work

Add required packages:
- `lottie-react-native` + `@shopify/react-native-skia` (Lottie peer dependency)
- `@shopify/flash-list` for virtualization
- Verify `react-native-reanimated` and `expo-haptics` are configured

**Manual QA:** Run app, verify no crash on startup

### 1.2 Create Design Token Extensions
**Testing:** Create `__tests__/recipeTokens.test.ts`

Create `/constants/recipeTokens.ts`:
```typescript
export const recipeTokens = {
  color: {
    primary: '#8DB89E',
    primaryDark: '#6FA083',
    text: '#2F3131',
    subtext: '#6C6F70',
    surface: '#FFFFFF',
    surfaceMuted: '#F6F7F6',
    divider: '#ECEFEA',
  },
  radius: { sm: 8, md: 12, lg: 16, xl: 24 },
  spacing: { xs: 6, sm: 10, md: 12, lg: 16, xl: 20, xxl: 28 },
  shadow: { card: { shadowOpacity: 0.08, shadowRadius: 12, elevation: 2 } },
};
```

**Run tests:** `npm test -- recipeTokens.test.ts`

### 1.3 Create Utility Functions
**Testing:** Create `__tests__/formatting.test.ts`

Add to `/utils/formatting.ts`:
- `formatServingsMultiplier(value: number): string`
- `formatLikeCount(count: number): string`

**Run tests:** `npm test -- formatting.test.ts`

## Phase 2: Shared Components & Hooks

### 2.1 Create Animation Hooks
**Testing:** Mock Reanimated and test hook logic

`/hooks/useRecipeAnimations.ts` with parallax, tab indicator, like animation, checkbox animation hooks

### 2.2 Create Lottie Assets
**Testing:** Verify JSON files are valid and loadable

Create `/assets/animations/checkbox-check.json` and `checkbox-uncheck.json`

**Manual QA:** Display test component with Lottie animation

### 2.3 Create Shared Components
**Testing:** Create component tests for DifficultyDots, MetadataChip, ServingsScaler

**Run tests:** `npm test`
**Manual QA:** Render components in test app view

[Continue with remaining phases...]

## Priority Breakdown (1-week sprint)

**Day 1-2: Foundation**
- Install dependencies (1.1) + Test
- Create design tokens and utilities (1.2, 1.3) + Test
- Create shared components (2.2, 2.3) + Test

**Day 3-4: RecipeCard**
- Implement new layout (3.1) + Test + Manual QA
- Add animations and interactions + Test
- Update props and accessibility + Test

**Day 5-6: RecipeModal** ✅ COMPLETE
- ✅ Implement parallax header and sticky tabs (4.1, 4.2) + Test + Manual QA
- ✅ Add servings scaler (4.3) + Test
- ✅ Implement animated checkboxes (4.4) + Test
- ✅ Add haptics and accessibility (4.8, 4.9) + Test

**Day 7: Stepper & Polish** 🚧 IN PROGRESS
- Implement cooking stepper mode (4.7) + Test + Manual QA
- Add FlashList integration (5.1, 5.2) + Test
- Final polish and testing (6.1-6.4) + Full regression suite

## Files Created ✅
- ✅ `/constants/recipeTokens.ts`
- ✅ `/utils/formatting.ts` (with `scaleIngredientQuantity` added in Phase 4)
- ✅ `/hooks/useRecipeAnimations.ts`
- ✅ `/components/recipe/DifficultyDots.tsx`
- ✅ `/components/recipe/MetadataChip.tsx`
- ✅ `/components/recipe/ServingsScaler.tsx`
- ✅ `/assets/animations/checkbox-check.json`
- ✅ `/assets/animations/checkbox-uncheck.json`
- ✅ `__tests__/recipeTokens.test.ts`
- ✅ `__tests__/formatting.test.ts`
- ✅ `components/recipe/__tests__/DifficultyDots.test.tsx`
- ✅ `components/recipe/__tests__/ServingsScaler.test.tsx`
- 🚧 `/components/recipe/CookingStepperSheet.tsx` (pending Phase 5)
- 🚧 `/utils/analytics.ts` (pending Phase 7)

## Files Modified ✅
- ✅ `/components/recipe/RecipeCard.tsx` (major redesign - Phase 3)
- ✅ `/components/recipe/RecipeModal.tsx` (major redesign - Phase 4)
- ✅ `/package.json` (dependencies added - Phase 1)
- ✅ `/components/recipe/index.ts` (new components exported)
- ✅ `/hooks/index.ts` (new hooks exported)
- ✅ `/utils/index.ts` (formatting utilities exported)
- ✅ `/jest.setup.ts` (FlashList and Lottie mocks added)
- 🚧 `/app/(tabs)/index.tsx` (FlashList integration - pending Phase 5)
