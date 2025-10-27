<!-- f89fbdbe-82ae-4313-a8bd-28f98c24cdef 6ddfe1bd-74ff-42fc-bd48-0f77f4394fef -->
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

🚧 **PHASE 3 IN PROGRESS** - RecipeCard Redesign
Starting the major redesign of RecipeCard with new layout, animations, and interactions

## Remaining Work

### Phase 3: RecipeCard Redesign (Day 3-4)

- Redesign layout with 4:3 image aspect ratio
- Move like/save/share to image overlay with gradient
- Update typography to match design tokens
- Add DifficultyDots component integration
- Implement fadeInUp entry animation with stagger
- Add press feedback animations
- Update accessibility labels
- Optimize image loading with expo-image

### Phase 4: RecipeModal Redesign (Day 5-6)

- Implement parallax header with 16:9 aspect ratio
- Add sticky tab bar with animated indicator
- Integrate ServingsScaler component
- Replace checkboxes with Lottie animations
- Add haptics for all interactions
- Comprehensive accessibility improvements

### Phase 5: Cooking Stepper Mode

- Create CookingStepperSheet component
- Implement step navigation
- Add progress tracking
- Success haptic on completion

### Phase 6: FlashList Integration

- Replace FlatList in feed with FlashList
- Add impression tracking
- Conditionally use FlashList for long ingredient lists

### Phase 7: Polish & Testing

- Error states for failed images
- Analytics integration
- Cross-platform testing
- Performance validation
- Accessibility audit

## Overview

Redesign RecipeModal and RecipeCard with precise layout specs, animations, servings scaler, and cooking stepper mode while maintaining existing functionality.

### To-dos

- [ ] Install lottie-react-native, @shopify/react-native-skia, and @shopify/flash-list dependencies
- [ ] Create recipeTokens.ts with new design system and map to existing tokens
- [ ] Create formatting utilities for servings fractions and like count display
- [ ] Create or source Lottie JSON files for checkbox animations
- [ ] Create useRecipeAnimations hook with parallax, tab indicator, and checkbox animations
- [ ] Create DifficultyDots, MetadataChip, and ServingsScaler components
- [ ] Redesign RecipeCard layout with 4:3 image, overlay controls, and new typography
- [ ] Add fadeInUp entry animation, press feedback, and like/save micro-animations to RecipeCard
- [ ] Update RecipeCard accessibility labels and performance optimizations
- [ ] Implement RecipeModal parallax header with 16:9 aspect ratio and gradient overlay
- [ ] Implement sticky tab bar with animated indicator using Reanimated
- [ ] Implement ServingsScaler with segmented control and ingredient quantity multiplication
- [ ] Replace Ionicons checkboxes with Lottie-animated checkboxes in ingredients tab
- [ ] Create CookingStepperSheet component with step navigation and progress tracking
- [ ] Add haptic feedback for tab switches, likes, saves, and cooking completion
- [ ] Add comprehensive VoiceOver labels, font scaling, and accessibility states
- [ ] Replace FlatList with FlashList in main recipe feed with impression tracking
- [ ] Conditionally use FlashList for long ingredients lists (>30 items)
- [ ] Create analytics utilities for tracking recipe interactions and impressions
- [ ] Add error handling for failed images and offline save capability
- [ ] Comprehensive testing across platforms, accessibility, and performance validation