# Components Directory

## Base Primitives (`components/base`)

| File | What it does | Notes |
| --- | --- | --- |
| [Text.tsx](../../components/base/Text.tsx) | Typography component mapping semantic sizes/weights to DM Sans fonts. | Enforces safe line heights and optional lowercase transform. |
| [Button.tsx](../../components/base/Button.tsx) | Animated button with variants (`primary`, `secondary`, `ghost`, `danger`). | Uses NativeWind tokens and provides icon slots + loading spinner. |
| [Input.tsx](../../components/base/Input.tsx) | Text input with label, helper/error text, optional icons. | Supports secure entry with toggle, accessible hints. |
| [TextArea.tsx](../../components/base/TextArea.tsx) | Multi-line input with counter and error messaging. | Allows child buttons (e.g., “I’m feeling lucky”) inside the field. |
| [Card.tsx](../../components/base/Card.tsx) | Surface container with consistent padding/shadow. | Used for recipe previews, settings items. |
| [Avatar.tsx](../../components/base/Avatar.tsx) | User avatar with fallback initials, borders, shadows. | Accepts size variants and optional status badge. |
| [Badge.tsx](../../components/base/Badge.tsx) | Count badge for icons (notifications). | Clamps large numbers to `99+`. |
| [BannerNotification.tsx](../../components/base/BannerNotification.tsx) | Inline banner for success/info/error messaging. | Supports auto-dismiss and manual close. |
| [Divider.tsx](../../components/base/Divider.tsx) | Themed horizontal rule. | Optional inset styling. |
| [EmptyState.tsx](../../components/base/EmptyState.tsx) | Friendly placeholder with icon, title, copy, CTA. | Widely used for empty feeds and drafts. |
| [ErrorState.tsx](../../components/base/ErrorState.tsx) | Fallback with retry button. | Accepts custom action handler. |
| [OptimizedImage.tsx](../../components/base/OptimizedImage.tsx) | Wraps `expo-image` with Supabase CDN resizing. | Accepts size presets (`thumbnail`, `medium`, `large`, `original`). |
| [Skeleton.tsx](../../components/base/Skeleton.tsx) | Simple rectangular skeleton shimmer. | Configurable width/height/radius. |
| [SkeletonLoader.tsx](../../components/base/SkeletonLoader.tsx) | Composite skeletons (`RecipeCardSkeleton`, `GeneratingSkeleton`). | Used during feed/cookbook loading states. |
| [ProgressiveRecipeSkeleton.tsx](../../components/base/ProgressiveRecipeSkeleton.tsx) | Multi-phase skeleton for recipe detail pages. | Animates through sections to mimic final layout. |
| [Spinner.tsx](../../components/base/Spinner.tsx) | Themed `ActivityIndicator` wrapper. | Sizes: `sm`, `md`, `lg`. |
| [SearchBar.tsx](../../components/base/SearchBar.tsx) | Search input with debounced callbacks and cancel button. | Shared by feed and modal search experiences. |
| [ComboBox.tsx](../../components/base/ComboBox.tsx) | Select control with modal options list. | Used for image styles, metadata selectors. |
| [TagInput.tsx](../../components/base/TagInput.tsx) | Chip-based multi-select input. | Handles freeform tag creation/removal. |
| [ErrorBoundary.tsx](../../components/base/ErrorBoundary.tsx) | React error boundary with fallback UI. | Wraps entire app in `_layout`. |
| [index.ts](../../components/base/index.ts) | Barrel export of base primitives. | Re-exports skeleton variants and combo box types. |

## Recipe Experience (`components/recipe`)

| File | What it does | Notes |
| --- | --- | --- |
| [RecipeCard.tsx](../../components/recipe/RecipeCard.tsx) | Feed card with hero image, metadata, and actions. | Supports multiple variants (`default`, `grid`, `compact`, `trending`) and integrates animation hooks. |
| [RecipeGridItem.tsx](../../components/recipe/RecipeGridItem.tsx) | Compact grid tile for profile/cookbook. | Optional overlay and delete/remix affordances. |
| [RecipeModal.tsx](../../components/recipe/RecipeModal.tsx) | Full-screen modal presentation of a recipe. | Shares layout tokens with detail page. |
| [RecipeCardSkeleton.tsx](../../components/recipe/RecipeCardSkeleton.tsx) | Skeleton for recipe cards. | Consumed by lists while data loads. |
| [RecipeSkeletonLoader.tsx](../../components/recipe/RecipeSkeletonLoader.tsx) | Combined skeleton states for detail flow. | Helps smooth transitions during fetches. |
| [CommentList.tsx](../../components/recipe/CommentList.tsx) | Renders comments with avatars and timestamps. | Supports delete handler for user’s own comments. |
| [CommentInput.tsx](../../components/recipe/CommentInput.tsx) | Text box + send button for posting comments. | Uses base components and exposes `onSubmit`. |
| [CookingStepperSheet.tsx](../../components/recipe/CookingStepperSheet.tsx) | Bottom sheet for cooking mode step tracking. | Interactive checklist linked to ingredients/steps. |
| [DifficultyDots.tsx](../../components/recipe/DifficultyDots.tsx) | Visual difficulty indicator (1–3). | Tested in `__tests__/DifficultyDots.test.tsx`. |
| [GeneratingModal.tsx](../../components/recipe/GeneratingModal.tsx) | In-place modal showing generation progress. | Mirrors full-screen generating screen but overlays forms. |
| [MetadataChip.tsx](../../components/recipe/MetadataChip.tsx) | Chip for style/meal type/spice metadata. | Color-coded using recipe tokens. |
| [RemixModal.tsx](../../components/recipe/RemixModal.tsx) | Collects remix instructions and triggers AI generation. | Validates input length, autopopulates original context. |
| [ServingsScaler.tsx](../../components/recipe/ServingsScaler.tsx) | Adjusts serving count with quick buttons. | Tested in `__tests__/ServingsScaler.test.tsx`. |
| [index.ts](../../components/recipe/index.ts) | Barrel export for recipe components. | Includes skeleton exports. |

## Create Workflow (`components/create`)

| File | What it does | Notes |
| --- | --- | --- |
| [AIRecipeForm.tsx](../../components/create/AIRecipeForm.tsx) | AI prompt form with character counter and inline CTA. | Imports shared `RANDOM_PROMPTS`, allows selecting image style via `ComboBox`. |
| [ManualRecipeForm.tsx](../../components/create/ManualRecipeForm.tsx) | Structured form for manual recipe entry. | Manages dynamic ingredient/step arrays and validation errors. |
| [TrendingRecipes.tsx](../../components/create/TrendingRecipes.tsx) | Carousel of trending recipes for inspiration. | Summaries from Supabase feed; tap to populate prompt/remix. |
| [EmptyTrending.tsx](../../components/create/EmptyTrending.tsx) | Placeholder when no trending data available. | Encourages user-generated content. |
| [ExampleChips.tsx](../../components/create/ExampleChips.tsx) | Quick chips for preset prompts/styles. | Helps users discover prompt ideas quickly. |
| [index.ts](../../components/create/index.ts) | Barrel export for create components. | Consolidates AI/manual exports. |

## Authentication (`components/auth`)

| File | What it does | Notes |
| --- | --- | --- |
| [GoogleButton.tsx](../../components/auth/GoogleButton.tsx) | Styled Google OAuth button. | Handles disabled/loading states, uses official brand colours. |
| [AppleButton.tsx](../../components/auth/AppleButton.tsx) | Apple sign-in button for iOS. | Uses `expo-apple-authentication`. |
| [EmailAuthForm.tsx](../../components/auth/EmailAuthForm.tsx) | Email/password register & login form. | Validates inputs, toggles between sign-in/up, surfaces Supabase errors. |
| [index.ts](../../components/auth/index.ts) | Barrel export for auth components. | — |

## Notifications & Search

| File | What it does | Notes |
| --- | --- | --- |
| [NotificationItem.tsx](../../components/notifications/NotificationItem.tsx) | Renders a single notification row with avatar, copy, actions. | Supports types: like, follow, comment, remix; uses theme colours. |
| [SearchModal.tsx](../../components/search/SearchModal.tsx) | Modal for searching recipes/users. | Uses `SearchBar`, debounces requests, handles local fallback. |
| [index.ts](../../components/notifications/index.ts) | Barrel export. | — |
| [index.ts](../../components/search/index.ts) | Barrel export. | — |
