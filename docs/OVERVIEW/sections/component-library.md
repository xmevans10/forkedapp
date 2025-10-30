# Component Library & Design System

## Design Tokens & Styling

- **Colours**: `constants/colors.ts` defines light/dark palettes consumed by `ThemeProvider` and base components.
- **Typography**: DM Sans scale in `constants/typography.ts`; `Text` component ensures consistent font sizing/line heights.
- **Spacing & Motion**: `constants/spacing.ts` (4/8pt grid) and `constants/motion.ts` (press/spring presets) keep interactions consistent.
- **Recipe Tokens**: `constants/recipeTokens.ts` provides palette + spacing tailored to recipe cards/modals.
- **NativeWind**: `tailwind.config.js` extends Tailwind tokens; `global.css` imports Tailwind layers for use with `className`.

## Base Layer Highlights

- **Inputs & Buttons**: `Input`, `TextArea`, and `Button` handle labels, validation, secure entry toggles, icons, and loading states.
- **Surfaces & Feedback**: `Card`, `BannerNotification`, `EmptyState`, `ErrorState`, and `Divider` deliver cohesive layouts.
- **Imagery**: `OptimizedImage` wraps `expo-image` with Supabase transformations; `Avatar` handles fallback initials and editable states.
- **Skeletons**: `Skeleton`, `SkeletonLoader`, and `ProgressiveRecipeSkeleton` provide reusable loading shimmers for cards/detail flows.
- **Search & Selection**: `SearchBar`, `ComboBox`, and `TagInput` support filtering, metadata selection, and tag management.
- **Error Handling**: `ErrorBoundary` wraps the app, preventing crash loops.

## Recipe Experience

- **`RecipeCard`**: Core feed tile supporting variants and animated press feedback. Note: difficulty prop is typed as `1 | 2 | 3 | 4`, which diverges from `easy/medium/hard` elsewhere—aligning types would avoid confusion.
- **Modals & Skeletons**: `RecipeModal` includes Lottie checkboxes, comment tabs, and stepper integration; `RecipeCardSkeleton`/`RecipeSkeletonLoader` smooth out loading states.
- **Interaction Components**: `RemixModal`, `GeneratingModal`, `CommentList/Input`, `ServingsScaler`, `MetadataChip`, and `CookingStepperSheet` compose the detailed experience.
- **Animation Hooks**: Many recipe components rely on `useRecipeAnimations` for parallax, like bounce, fade-in (kept separate from UI components).

## Create Workflow

- **`AIRecipeForm`**: Prompt entry with inline CTA, char counter, dynamic error messaging, and shared `RANDOM_PROMPTS`.
- **`ExampleChips`**: Animated chip row offering quick prompt ideas.
- **`ManualRecipeForm`**: Rich form handling dynamic ingredient/step arrays, metadata selectors, and validation.
- **`TrendingRecipes` / `EmptyTrending`**: Provide inspiration feed or friendly fallback when trending data absent.

## Auth & Misc

- **Auth Buttons**: `GoogleButton` and `AppleButton` match platform brand guidelines; `EmailAuthForm` handles both sign-in and sign-up.
- **Notifications/Search**: `NotificationItem` renders various notification types with accessible actions; `SearchModal` provides debounced global search inside a modal shell.

## Suggested Improvements

1. **Type Consistency**: Align difficulty types between `RecipeCard` (`1/2/3/4`) and recipe data (`'easy' | 'medium' | 'hard'`) to prevent mismatches.
2. **Storybook/Docs**: Introduce Expo Storybook or similar to visualise component states (loading, error, empty) for designers/testers.
3. **Accessibility Audit**: Ensure Ionicons and buttons include `accessibilityLabel` (especially in recipe cards and trending carousels).
4. **Memoisation**: Large components like `RecipeCard` and `RecipeModal` could benefit from memoisation or splitting into subcomponents to reduce re-renders.
