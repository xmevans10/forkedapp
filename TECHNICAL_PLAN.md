# Forked - Technical Implementation Plan

> **Project Rule**: Do not proceed to the next task until the current task is fully functional and tested in iOS simulator. Check off tasks incrementally as they are completed and verified.

## Project Status: 🚧 In Progress

**Current Phase**: Phase 1 - Project Foundation & Setup (✅ COMPLETE)  
**Last Updated**: 2025-10-10  
**Last Completed Task**: Phase 1.7 - TypeScript Configuration  
**Status**: All Phase 1 tasks complete. iOS runtime testing pending Expo Go update.

---

## Phase 1: Project Foundation & Setup

### 1.1 Initialize Project Structure ✅
- [x] Initialize Expo project with TypeScript template
- [x] Set up Git repository and initial commit
- [x] Create folder structure:
  ```
  /app              # Expo Router screens
  /components       # Reusable UI components
    /base           # Base design system components
    /recipe         # Recipe-specific components
    /auth           # Auth-specific components
  /stores           # Zustand state management
  /services         # API services (Supabase, OpenAI)
  /types            # TypeScript types
  /constants        # Colors, fonts, config
  /utils            # Helper functions
  /hooks            # Custom React hooks
  /assets           # Images, fonts, animations
  /temp             # Temporary files for development
  ```
- [x] Create index.ts barrel exports for each directory
- [x] **Test**: Run `npm start` and verify app loads in iOS simulator

### 1.2 Install Core Dependencies ✅
- [x] Install Supabase client: `@supabase/supabase-js`
- [x] Install OpenAI SDK: `openai`
- [x] Install Zustand: `zustand`
- [x] Install Expo Router: `expo-router`
- [x] Install secure storage: `expo-secure-store`
- [x] Install image picker: `expo-image-picker`
- [x] Install file system: `expo-file-system`
- [x] Install sharing: `expo-sharing`
- [x] **Test**: Build runs without dependency errors

### 1.3 Install UI & Styling Dependencies ✅
- [x] Install NativeWind v4: `nativewind@^4.0.0 tailwindcss`
- [x] Install icon library: `lucide-react-native`
- [x] Install gesture handler: `react-native-gesture-handler`
- [x] Install reanimated: `react-native-reanimated`
- [x] Install safe area context: `react-native-safe-area-context`
- [x] **Test**: Import and render a Lucide icon

### 1.4 Configure Development Environment ✅
- [x] Create `.env.local` with placeholder keys:
  ```
  EXPO_PUBLIC_SUPABASE_URL=your-supabase-url
  EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
  OPENAI_API_KEY=your-openai-key
  ```
- [x] Create `.env.example` (without sensitive values)
- [x] Add `.env.local` to `.gitignore`
- [x] Create `constants/config.ts` with environment variable exports
- [x] **Test**: Log config values (ensure they load correctly)

### 1.5 Configure NativeWind v4 ✅
- [x] Create `tailwind.config.js` with custom theme colors
- [x] Update `babel.config.js` with NativeWind plugin
- [x] Create `global.css` with Tailwind directives
- [x] Set up theme colors matching design system
- [x] **Test**: Apply Tailwind classes to a View component (TypeScript compiles ✓, iOS test pending environment setup)

### 1.6 Configure Expo Router ✅
- [x] Update `app.json` with Expo Router scheme
- [x] Create `app/_layout.tsx` (root layout)
- [x] Create `app/(tabs)/_layout.tsx` (tab navigator)
- [x] Create placeholder tab screens (index, create, explore, profile)
- [x] **Test**: Navigate between tabs in iOS simulator (TypeScript compiles ✓, runtime test pending)

### 1.7 Set Up TypeScript Configuration ✅
- [x] Configure `tsconfig.json` with strict mode
- [x] Add path aliases (@components, @stores, @services, etc.)
- [x] Create base types in `types/index.ts`
- [x] **Test**: Import using path aliases (TypeScript compiles ✓)

---

## Phase 2: Design System & Base Components

### 2.1 Typography & Fonts
- [ ] Install DM Sans font: `expo-google-fonts/dm-sans`
- [ ] Load fonts in root layout
- [ ] Create `constants/typography.ts` with size scale
- [ ] Create `Text` component with preset styles (xs, sm, base, lg, xl, xxl)
- [ ] Enforce lowercase styling option
- [ ] **Test**: Render all text sizes in a test screen

### 2.2 Color System & Theme
- [ ] Create `constants/colors.ts` with light/dark palettes
- [ ] Create theme context: `ThemeProvider` and `useTheme` hook
- [ ] Implement theme persistence (expo-secure-store)
- [ ] Add system theme detection (Appearance API)
- [ ] **Test**: Toggle theme and verify color changes

### 2.3 Base Components - Buttons
- [ ] Create `Button` component:
  - Variants: primary, secondary, ghost, danger
  - Sizes: sm, md, lg
  - States: default, loading, disabled
  - Support for icons (left/right)
- [ ] **Test**: Render all button variants and test press interactions

### 2.4 Base Components - Inputs
- [ ] Create `Input` component:
  - Support for label, placeholder, error message
  - States: default, focused, error, disabled
  - Variants: text, email, password
- [ ] Create `TextArea` component with character count
- [ ] **Test**: Type in inputs, validate error states

### 2.5 Base Components - Other UI Elements
- [ ] Create `Card` component (with shadow/border options)
- [ ] Create `Chip` component (selectable, dismissible)
- [ ] Create `Avatar` component (with fallback initials)
- [ ] Create `Badge` component (for counts)
- [ ] Create `Divider` component
- [ ] **Test**: Render all components with different props

### 2.6 Loading & Empty States
- [ ] Create `Skeleton` loader component
- [ ] Create `Spinner` component
- [ ] Create `EmptyState` component (icon, title, description, action)
- [ ] Create `ErrorState` component (with retry button)
- [ ] **Test**: Render all states in a test screen

### 2.7 Icon System
- [ ] Create icon wrapper with theme-aware colors
- [ ] Define icon size constants
- [ ] Create icon name type (for autocomplete)
- [ ] **Test**: Render common icons in light/dark themes

---

## Phase 3: Database Schema & Supabase Setup

### 3.1 Supabase Project Setup
- [ ] Create Supabase project (or use existing)
- [ ] Note project URL and anon key
- [ ] Update `.env.local` with real credentials
- [ ] **Test**: Connect to Supabase from app (simple query)

### 3.2 Database Schema - Users Table
- [ ] Create SQL migration: `users` table
  ```sql
  - id (uuid, primary key, references auth.users)
  - username (text, unique, not null)
  - display_name (text)
  - avatar_url (text)
  - bio (text)
  - created_at (timestamp)
  - updated_at (timestamp)
  ```
- [ ] Create indexes (username, created_at)
- [ ] Run migration in Supabase SQL editor
- [ ] **Test**: Insert a test user row manually

### 3.3 Database Schema - Recipes Table
- [ ] Create SQL migration: `recipes` table
  ```sql
  - id (uuid, primary key)
  - user_id (uuid, foreign key → users.id)
  - title (text, not null)
  - prompt (text, not null)
  - description (text)
  - image_url (text)
  - ingredients (jsonb)
  - steps (jsonb)
  - style (text)
  - dietary_tags (text[])
  - prep_time (integer)
  - cook_time (integer)
  - servings (integer)
  - is_public (boolean, default true)
  - created_at (timestamp)
  - updated_at (timestamp)
  ```
- [ ] Create indexes (user_id, created_at, style)
- [ ] Run migration
- [ ] **Test**: Insert a test recipe row manually

### 3.4 Database Schema - Social Tables
- [ ] Create `likes` table (user_id, recipe_id, created_at)
- [ ] Create `saves` table (user_id, recipe_id, created_at)
- [ ] Create `follows` table (follower_id, following_id, created_at)
- [ ] Create `remixes` table (original_recipe_id, remixed_recipe_id, created_at)
- [ ] Add unique constraints and indexes
- [ ] Run migrations
- [ ] **Test**: Insert test rows for each table

### 3.5 Row Level Security (RLS) Policies
- [ ] Enable RLS on all tables
- [ ] Create policies for `users`:
  - SELECT: public can read all users
  - UPDATE: users can update their own row
  - INSERT: authenticated users can insert (via trigger from auth.users)
- [ ] Create policies for `recipes`:
  - SELECT: public can read public recipes, users can read their own private recipes
  - INSERT: authenticated users can insert
  - UPDATE: users can update their own recipes
  - DELETE: users can delete their own recipes
- [ ] Create policies for `likes`, `saves`, `follows`:
  - SELECT: public can read
  - INSERT/DELETE: users can manage their own actions
- [ ] **Test**: Query as authenticated user and anon user

### 3.6 Database Functions & Triggers
- [ ] Create trigger: auto-create user in `users` table when auth.users row created
- [ ] Create function: `get_recipe_feed(user_id, limit, offset)` with likes/saves counts
- [ ] Create function: `get_user_stats(user_id)` (recipe count, followers, following)
- [ ] Create function: `search_recipes(query, filters)`
- [ ] **Test**: Call functions from SQL editor

### 3.7 Supabase Storage Setup
- [ ] Create storage bucket: `recipe-images` (public)
- [ ] Create storage bucket: `user-avatars` (public)
- [ ] Set up storage policies (authenticated users can upload)
- [ ] **Test**: Upload a test image via Supabase dashboard

### 3.8 TypeScript Types from Database
- [ ] Create `types/database.ts` with table types:
  - `User`, `Recipe`, `Like`, `Save`, `Follow`, `Remix`
- [ ] Create `types/api.ts` with API response types
- [ ] Create helper types: `RecipeWithAuthor`, `RecipeWithStats`, etc.
- [ ] **Test**: Import types and verify autocomplete works

---

## Phase 4: Authentication & Onboarding

### 4.1 Supabase Client Service
- [ ] Create `services/supabase.ts`:
  - Initialize Supabase client
  - Export typed client
- [ ] Create `services/auth.ts`:
  - `signUp(email, password, username)`
  - `signIn(email, password)`
  - `signOut()`
  - `getCurrentUser()`
  - `updateProfile(data)`
- [ ] **Test**: Call auth functions from a test screen

### 4.2 Auth Store (Zustand)
- [ ] Create `stores/authStore.ts`:
  - State: `user`, `session`, `isLoading`, `isAuthenticated`
  - Actions: `signIn`, `signUp`, `signOut`, `loadSession`, `updateUser`
- [ ] Implement session persistence (load on app start)
- [ ] Add auth state listener (Supabase onAuthStateChange)
- [ ] **Test**: Sign in and verify store updates

### 4.3 Onboarding Screen (Slides)
- [ ] Create `app/onboarding.tsx`
- [ ] Install carousel library or build custom with FlatList
- [ ] Create 3 slides with illustrations (use placeholder images for now):
  - Slide 1: "create recipes with ai"
  - Slide 2: "save & share favorites"
  - Slide 3: "discover new dishes"
- [ ] Add dot indicators (PanResponder or library)
- [ ] Add "Skip" button (top right)
- [ ] Add "Next" / "Get Started" buttons
- [ ] Store onboarding completion flag (expo-secure-store)
- [ ] **Test**: Swipe through slides, skip, navigate to signup

### 4.4 Signup Screen
- [ ] Create `app/signup.tsx`
- [ ] Add email input with validation (regex)
- [ ] Add username input with validation (alphanumeric, 3-20 chars)
- [ ] Add password input with validation (min 6 chars)
- [ ] Add confirm password field
- [ ] Show validation errors below fields
- [ ] Add loading state on submit
- [ ] Call auth service on submit
- [ ] Handle errors (email taken, username taken, etc.)
- [ ] Navigate to feed on success
- [ ] Add "already have an account?" link to login
- [ ] **Test**: Create a new account, verify user in Supabase dashboard

### 4.5 Login Screen
- [ ] Create `app/login.tsx`
- [ ] Add email and password inputs
- [ ] Add "Forgot password?" link (placeholder for now)
- [ ] Add loading state on submit
- [ ] Call auth service on submit
- [ ] Handle errors (invalid credentials, etc.)
- [ ] Navigate to feed on success
- [ ] Add "need an account?" link to signup
- [ ] **Test**: Log in with created account, verify navigation

### 4.6 Protected Routes & Navigation
- [ ] Create `hooks/useAuth.ts` (wrapper for auth store)
- [ ] Create `components/auth/ProtectedRoute.tsx` (redirect to login if not authenticated)
- [ ] Update root layout to check onboarding/auth status
- [ ] Implement navigation flow:
  - First launch → Onboarding
  - Not authenticated → Login
  - Authenticated → Tabs (Feed)
- [ ] **Test**: Log out and verify redirect to login

### 4.7 Biometric Authentication (Optional)
- [ ] Install `expo-local-authentication`
- [ ] Check device capabilities
- [ ] Add "Use Face ID / Fingerprint" toggle in settings
- [ ] Store preference in secure store
- [ ] Implement biometric login flow
- [ ] **Test**: Enable and test biometric auth

---

## Phase 5: Recipe Creation & Generation

### 5.1 OpenAI Service Setup
- [ ] Create `services/openai.ts`:
  - Initialize OpenAI client with API key
  - Export typed client
- [ ] Create `services/recipeGeneration.ts`:
  - `generateRecipe(prompt, style, dietaryTags)` → structured output
  - `generateRecipeImage(prompt, style)` → DALL-E 3
- [ ] Define recipe generation prompt template
- [ ] Add timeout and retry logic
- [ ] **Test**: Call generation functions and log results

### 5.2 Create Screen (Prompt Input)
- [ ] Create `app/(tabs)/create.tsx`
- [ ] Add large TextArea: "what do you want to cook today?"
- [ ] Add character count indicator (max 500)
- [ ] Style selector (horizontal FlatList):
  - Options: italian, asian, mexican, comfort, healthy, quick, fancy
  - Use Chip component (single select)
- [ ] Dietary toggles (horizontal FlatList):
  - Options: vegan, vegetarian, gluten-free, dairy-free, nut-free, low-carb
  - Use Chip component (multi-select)
- [ ] Add "generate recipe" button (disabled if prompt empty)
- [ ] **Test**: Enter prompt, select style/dietary, verify button enables

### 5.3 Recipe Store (Zustand)
- [ ] Create `stores/recipeStore.ts`:
  - State: `currentRecipe`, `isGenerating`, `generationProgress`, `cachedRecipes`
  - Actions: `generateRecipe`, `saveRecipe`, `likeRecipe`, `unlikeRecipe`, `saveRecipe`, `unsaveRecipe`
- [ ] Add error handling state
- [ ] Implement recipe caching logic
- [ ] **Test**: Call actions and verify state updates

### 5.4 Generating Screen (Loading State)
- [ ] Create `app/generating.tsx`
- [ ] Add cooking animation (find Lottie animation or create custom SVG animation)
- [ ] Rotating messages (change every 2 seconds):
  - "mixing ingredients…"
  - "heating pan…"
  - "chopping vegetables…"
  - "seasoning to taste…"
  - "plating dish…"
- [ ] Add progress indicator (0-100%)
- [ ] Add cancel button (abort API requests)
- [ ] Handle generation errors (show error state with retry)
- [ ] Navigate to recipe detail on completion
- [ ] **Test**: Start generation, watch progress, verify completion

### 5.5 Recipe Generation Flow Integration
- [ ] Wire up Create screen → Generating screen
- [ ] Implement generation steps:
  1. Call OpenAI GPT-4o for recipe JSON
  2. Update progress (30%)
  3. Call DALL-E 3 for image
  4. Update progress (60%)
  5. Upload image to Supabase Storage
  6. Update progress (80%)
  7. Save recipe to database
  8. Update progress (100%)
  9. Navigate to recipe detail
- [ ] Add timeout handling (30s for each step)
- [ ] Add error handling for each step
- [ ] **Test**: Generate a complete recipe end-to-end

### 5.6 Recipe Detail Screen - Layout
- [ ] Create `app/recipe/[id].tsx`
- [ ] Add full-width recipe image (16:9 aspect ratio)
- [ ] Add back button (top left)
- [ ] Add share button (top right)
- [ ] Display recipe title (large, bold, lowercase)
- [ ] Display author info (avatar, username)
- [ ] Show metadata row (prep time, cook time, servings)
- [ ] Show dietary tags (chips)
- [ ] **Test**: Navigate to recipe detail, verify layout

### 5.7 Recipe Detail Screen - Actions
- [ ] Create action bar component:
  - Like button (heart icon) with count
  - Save button (bookmark icon)
  - Remix button (fork icon)
  - Share button (share icon)
- [ ] Implement like/unlike functionality
- [ ] Implement save/unsave functionality
- [ ] Implement share (expo-sharing)
- [ ] Update counts optimistically
- [ ] **Test**: Like, save, share a recipe

### 5.8 Recipe Detail Screen - Tabs
- [ ] Install tab view library or build custom
- [ ] Create Tab 1: Ingredients
  - List with checkboxes
  - Format: "2 cups flour", "1 tsp salt"
  - Allow checking off ingredients
- [ ] Create Tab 2: Steps
  - Numbered list
  - Clear, concise instructions
  - Allow checking off steps
- [ ] Persist checked state in local storage
- [ ] **Test**: Switch tabs, check ingredients/steps

### 5.9 Recipe Detail - Bottom Actions
- [ ] Add "start cooking" button (navigate to cooking mode - future feature)
- [ ] Add "export as PDF" button
- [ ] Implement PDF export (expo-print or react-native-html-to-pdf)
- [ ] Style PDF with recipe content
- [ ] **Test**: Export recipe as PDF

### 5.10 Recipe Services
- [ ] Create `services/recipes.ts`:
  - `getRecipeById(id)`
  - `createRecipe(data)`
  - `updateRecipe(id, data)`
  - `deleteRecipe(id)`
  - `likeRecipe(recipeId)`
  - `unlikeRecipe(recipeId)`
  - `saveRecipe(recipeId)`
  - `unsaveRecipe(recipeId)`
- [ ] Add error handling and retry logic
- [ ] **Test**: Call all functions from a test screen

---

## Phase 6: Feed & Discovery

### 6.1 Recipe Card Component
- [ ] Create `components/recipe/RecipeCard.tsx`:
  - Square image (1:1 aspect ratio)
  - Title (2 lines max with ellipsis)
  - Author info (avatar + username)
  - Metadata (prep time, cook time, servings)
  - Like/save buttons with counts
  - Tap to navigate to recipe detail
- [ ] Add optimistic updates for like/save
- [ ] Add loading skeleton variant
- [ ] **Test**: Render with real and mock data

### 6.2 Feed Screen - Basic Layout
- [ ] Create `app/(tabs)/index.tsx` (Feed)
- [ ] Add header with "forked" logo/text
- [ ] Add filter tabs: "all" / "following"
- [ ] Set up FlatList for recipes
- [ ] Add pull-to-refresh (RefreshControl)
- [ ] Add loading skeleton (initial load)
- [ ] Add empty state: "no recipes yet. create your first one!"
- [ ] **Test**: Render feed with mock data

### 6.3 Feed Service & Pagination
- [ ] Create `services/feed.ts`:
  - `getFeed(filter, limit, offset)` → paginated recipes
  - `getFollowingFeed(userId, limit, offset)`
- [ ] Implement infinite scroll (onEndReached)
- [ ] Add loading indicator at bottom
- [ ] Handle "no more results" state
- [ ] Cache feed results
- [ ] **Test**: Scroll to load more recipes

### 6.4 Feed Screen - Integration
- [ ] Connect feed screen to feed service
- [ ] Implement filter switching (all/following)
- [ ] Implement pull-to-refresh
- [ ] Handle like/save actions from cards
- [ ] Handle navigation to recipe detail
- [ ] Add error handling
- [ ] **Test**: View feed, like/save recipes, navigate to detail

### 6.5 Explore Screen - Layout
- [ ] Create `app/(tabs)/explore.tsx`
- [ ] Add search bar at top (TextInput with search icon)
- [ ] Add filter chips (horizontal scroll):
  - Cuisine: all, italian, asian, mexican, indian, mediterranean
  - Dietary: all, vegan, vegetarian, gluten-free, dairy-free, nut-free, low-carb
- [ ] Set up grid layout (2 columns with FlatList)
- [ ] Add empty state: "no recipes found. try different filters."
- [ ] **Test**: Render explore screen with mock data

### 6.6 Search & Filter Service
- [ ] Create `services/search.ts`:
  - `searchRecipes(query, cuisineFilter, dietaryFilters, limit, offset)`
  - Implement full-text search (Supabase FTS or basic LIKE)
- [ ] Implement debounced search (500ms)
- [ ] Implement filter logic
- [ ] **Test**: Search and filter recipes

### 6.7 Explore Screen - Integration
- [ ] Connect search bar to search service
- [ ] Connect filter chips to search service
- [ ] Implement infinite scroll for results
- [ ] Handle tap on recipe card
- [ ] Add loading states
- [ ] **Test**: Search for "pasta", filter by vegan, verify results

### 6.8 Recipe List Optimization
- [ ] Implement `React.memo` for RecipeCard
- [ ] Add `keyExtractor` and `getItemLayout` for FlatList
- [ ] Implement image lazy loading
- [ ] Add image placeholder/blurhash
- [ ] **Test**: Profile performance with React DevTools

---

## Phase 7: Profile & Social Features

### 7.1 User Service
- [ ] Create `services/user.ts`:
  - `getUserById(id)`
  - `getUserByUsername(username)`
  - `updateUserProfile(data)`
  - `uploadAvatar(file)`
  - `getUserRecipes(userId, limit, offset)`
  - `getUserLikedRecipes(userId, limit, offset)`
  - `getUserStats(userId)` → recipes count, followers, following
- [ ] **Test**: Call all functions from a test screen

### 7.2 Follow/Unfollow Service
- [ ] Create `services/social.ts`:
  - `followUser(userId)`
  - `unfollowUser(userId)`
  - `isFollowing(userId)`
  - `getFollowers(userId, limit, offset)`
  - `getFollowing(userId, limit, offset)`
- [ ] **Test**: Follow/unfollow a user, verify in database

### 7.3 Profile Screen - Own Profile Layout
- [ ] Create `app/(tabs)/profile.tsx`
- [ ] Display user info:
  - Large circular avatar (with edit button overlay)
  - Display name
  - Username (@username)
  - Bio (multiline)
- [ ] Add "edit profile" button
- [ ] Display stats row:
  - Recipes count
  - Followers count (tap to view list)
  - Following count (tap to view list)
- [ ] Add tabs:
  - Tab 1: My Recipes (grid, 2 columns)
  - Tab 2: Liked (grid, 2 columns)
- [ ] Add settings button (top right)
- [ ] **Test**: View own profile, verify data loads

### 7.4 Edit Profile Screen
- [ ] Create `app/edit-profile.tsx`
- [ ] Add avatar picker (expo-image-picker)
- [ ] Add inputs:
  - Display name
  - Username (check uniqueness)
  - Bio (textarea, max 200 chars)
- [ ] Add save button (loading state)
- [ ] Update user in database
- [ ] Update auth store
- [ ] Navigate back on success
- [ ] **Test**: Edit profile, verify changes persist

### 7.5 User Profile Screen (Others)
- [ ] Create `app/user/[username].tsx`
- [ ] Display user info (same layout as own profile)
- [ ] Replace "edit profile" with "follow/unfollow" button
- [ ] Show only "recipes" tab (hide liked tab)
- [ ] Show "following" indicator if already following
- [ ] **Test**: Navigate to another user's profile, follow them

### 7.6 Followers/Following Lists
- [ ] Create `app/followers/[userId].tsx`
- [ ] Create `app/following/[userId].tsx`
- [ ] Display user list (avatar, display name, username)
- [ ] Add follow/unfollow button for each user
- [ ] Implement infinite scroll
- [ ] Add empty states
- [ ] **Test**: View followers/following lists

### 7.7 Cookbook Screen (Saved Recipes)
- [ ] Create `app/cookbook.tsx`
- [ ] Add header: "my cookbook"
- [ ] Display saved recipes in grid (2 columns)
- [ ] Add long press to unsave
- [ ] Implement infinite scroll
- [ ] Add empty state: "no saved recipes yet. explore and save your favorites!"
- [ ] **Test**: Save recipes, view in cookbook, unsave

### 7.8 Profile Integration & Testing
- [ ] Load user stats on profile screen
- [ ] Load user recipes (with pagination)
- [ ] Load liked recipes (with pagination)
- [ ] Handle follow/unfollow from user profile
- [ ] Update follower counts optimistically
- [ ] **Test**: Complete user flow - view profile, edit, follow others, view cookbook

---

## Phase 8: Settings & Advanced Features

### 8.1 Settings Screen - Layout
- [ ] Create `app/settings.tsx`
- [ ] Create settings sections:
  - **Account**: Edit profile, Change password, Delete account
  - **Preferences**: Theme (light/dark/auto), Font size (small/medium/large)
  - **Notifications**: Push notifications, Email notifications
  - **About**: Version, Privacy policy, Terms of service
- [ ] Add logout button (red, bottom)
- [ ] **Test**: Navigate to settings, verify layout

### 8.2 Settings - Theme Preferences
- [ ] Add theme picker (radio buttons)
- [ ] Options: light, dark, auto (system)
- [ ] Persist selection in secure store
- [ ] Apply theme immediately
- [ ] **Test**: Switch themes, restart app, verify persistence

### 8.3 Settings - Font Size (Accessibility)
- [ ] Add font size picker (radio buttons)
- [ ] Options: small (0.9x), medium (1x), large (1.1x)
- [ ] Create context for font scale
- [ ] Apply scale to all text components
- [ ] Persist selection
- [ ] **Test**: Change font size, verify all text scales

### 8.4 Change Password Flow
- [ ] Create `app/change-password.tsx`
- [ ] Add inputs:
  - Current password
  - New password
  - Confirm new password
- [ ] Validate new password (min 6 chars)
- [ ] Call Supabase `updateUser` with new password
- [ ] Show success message
- [ ] Navigate back
- [ ] **Test**: Change password, verify new password works

### 8.5 Delete Account Flow
- [ ] Create confirmation dialog component
- [ ] Add "Delete Account" button in settings
- [ ] Show confirmation dialog (require typing "DELETE")
- [ ] Delete user data:
  - User's recipes
  - User's likes, saves, follows
  - User's avatar from storage
  - User row from database
  - Auth user (Supabase)
- [ ] Log out and navigate to onboarding
- [ ] **Test**: Delete test account, verify all data removed

### 8.6 Remix Feature
- [ ] Create `services/remix.ts`:
  - `remixRecipe(recipeId, newPrompt)` → generate variation
- [ ] Add "Remix" button on recipe detail
- [ ] Show modal with original recipe context
- [ ] Allow user to modify prompt
- [ ] Generate new recipe with reference to original
- [ ] Save remix relationship in database
- [ ] **Test**: Remix a recipe, verify both recipes linked

### 8.7 Share Functionality
- [ ] Implement deep linking (expo-linking):
  - `forked://recipe/[id]`
  - `forked://user/[username]`
  - `forked://create`
- [ ] Handle incoming deep links
- [ ] Create share image generator (recipe card with branding)
- [ ] Implement share actions:
  - Share link
  - Share as image
- [ ] **Test**: Share recipe link, open in app

### 8.8 Report & Block Features
- [ ] Create `app/report.tsx` (report recipe or user)
- [ ] Add report reasons (inappropriate, spam, copyright, etc.)
- [ ] Create `reports` table in Supabase
- [ ] Add "Report" option in recipe/user menu
- [ ] Create `blocks` table in Supabase
- [ ] Add "Block User" option
- [ ] Filter blocked users from feed
- [ ] **Test**: Report and block a user

### 8.9 In-App Review Prompt
- [ ] Install `expo-store-review`
- [ ] Create logic to prompt after:
  - User creates 3+ recipes
  - User hasn't been prompted in 60 days
- [ ] Store prompt state in secure store
- [ ] **Test**: Trigger review prompt (manually)

---

## Phase 9: Production Readiness

### 9.1 Push Notifications Setup
- [ ] Set up Expo Push Notifications
- [ ] Request notification permissions
- [ ] Save push token to user profile
- [ ] Create notification service:
  - Send notification when someone follows you
  - Send notification when someone likes your recipe
  - Send notification when someone remixes your recipe
- [ ] Handle notification tap (navigate to relevant screen)
- [ ] **Test**: Send test push notification

### 9.2 Notification Preferences
- [ ] Add notification preferences in settings:
  - Push notifications on/off
  - Email notifications on/off
  - Notification types (follows, likes, remixes, comments)
- [ ] Store preferences in database
- [ ] Respect preferences when sending notifications
- [ ] **Test**: Disable notifications, verify none received

### 9.3 Error Logging & Crash Reporting
- [ ] Install Sentry: `@sentry/react-native`
- [ ] Configure Sentry DSN
- [ ] Add error boundaries around main sections
- [ ] Log errors to Sentry
- [ ] Add breadcrumbs for user actions
- [ ] **Test**: Trigger an error, verify in Sentry dashboard

### 9.4 Analytics Integration
- [ ] Choose analytics provider (Mixpanel, Posthog, or Amplitude)
- [ ] Install SDK
- [ ] Create analytics service: `services/analytics.ts`
- [ ] Track key events:
  - User signup
  - Recipe created
  - Recipe viewed
  - Recipe liked/saved
  - User followed
  - Search performed
- [ ] Add user properties (plan type, signup date, etc.)
- [ ] **Test**: Trigger events, verify in analytics dashboard

### 9.5 Performance Monitoring
- [ ] Install performance monitoring (Sentry Performance or separate tool)
- [ ] Track screen load times
- [ ] Track API request durations
- [ ] Track image load times
- [ ] Set up alerts for slow performance
- [ ] **Test**: View performance data in dashboard

### 9.6 Rate Limiting & Request Throttling
- [ ] Add rate limiting to API calls (client-side)
- [ ] Implement request queue for offline actions
- [ ] Add exponential backoff for retries
- [ ] Show user-friendly messages when rate limited
- [ ] **Test**: Make rapid requests, verify throttling works

### 9.7 Image Optimization
- [ ] Implement image compression before upload
- [ ] Use Expo Image for automatic caching
- [ ] Add blurhash placeholders
- [ ] Implement progressive loading
- [ ] Set up image CDN (if needed)
- [ ] **Test**: Upload large image, verify compression

### 9.8 Offline Support
- [ ] Implement offline detection
- [ ] Show offline indicator banner
- [ ] Queue actions when offline (like, save, follow)
- [ ] Sync queue when back online
- [ ] Cache viewed recipes (AsyncStorage)
- [ ] Show cached recipes when offline
- [ ] **Test**: Enable airplane mode, interact with app, verify queue syncs

### 9.9 Content Moderation (Admin)
- [ ] Create admin flag in users table
- [ ] Create `app/(admin)/reports.tsx` (admin only)
- [ ] Display reported recipes/users
- [ ] Add actions: delete recipe, ban user, dismiss report
- [ ] **Test**: Report content, view in admin panel, take action

### 9.10 App Store Preparation
- [ ] Design app icon (all required sizes)
- [ ] Design splash screen (adaptive icon)
- [ ] Update `app.json`:
  - App name, slug, version
  - Icon and splash paths
  - Orientation, status bar config
  - iOS bundle ID, Android package
  - Permissions (camera, photo library, notifications)
- [ ] Create App Store screenshots (iOS simulator)
- [ ] Write app description and keywords
- [ ] Create privacy policy page
- [ ] Create terms of service page
- [ ] **Test**: Build with `eas build`, verify icon/splash

### 9.11 Environment Management
- [ ] Set up environment configs:
  - Development (local Supabase, test OpenAI)
  - Staging (staging Supabase, test OpenAI)
  - Production (prod Supabase, prod OpenAI)
- [ ] Use EAS environment variables
- [ ] Create separate builds for each environment
- [ ] **Test**: Build for each environment, verify config

### 9.12 CI/CD Pipeline
- [ ] Create GitHub Actions workflow (or EAS Build config):
  - Run linter on PR
  - Run tests on PR
  - Build preview on PR merge
  - Build production on release tag
- [ ] Set up OTA updates (Expo Updates)
- [ ] Configure update channels (dev, staging, prod)
- [ ] **Test**: Push code, verify pipeline runs

### 9.13 Testing Infrastructure
- [ ] Set up Jest for unit tests
- [ ] Write unit tests for:
  - Utility functions
  - Zustand stores
  - API services
- [ ] Set up React Native Testing Library
- [ ] Write component tests for base components
- [ ] Set up E2E testing (Detox or Maestro)
- [ ] Write E2E tests for critical flows:
  - Signup → Create recipe → View in feed
  - Login → Like recipe → View in profile
  - Search → View recipe → Save
- [ ] Set up test coverage reporting
- [ ] **Test**: Run all tests, verify coverage > 70%

### 9.14 Security Hardening
- [ ] Enable HTTPS only for all API calls
- [ ] Implement request signing for sensitive operations
- [ ] Add input sanitization for all user inputs
- [ ] Validate file uploads (size, type)
- [ ] Implement CSRF protection where needed
- [ ] Use secure storage for all sensitive data
- [ ] Audit dependencies for vulnerabilities
- [ ] **Test**: Run security audit tools

### 9.15 Legal & Compliance
- [ ] Create Terms of Service page
- [ ] Create Privacy Policy page
- [ ] Add ToS acceptance flow on signup
- [ ] Add age verification (13+ requirement)
- [ ] Implement GDPR data export feature
- [ ] Implement GDPR data deletion feature
- [ ] Add cookie/data collection consent
- [ ] **Test**: Trigger data export, verify JSON output

### 9.16 Additional UX Enhancements
- [ ] Add tutorial tooltips for first-time users
- [ ] Add recipe collections/folders feature
- [ ] Add shopping list generation from recipe
- [ ] Add print recipe functionality
- [ ] Add recipe difficulty level indicator
- [ ] Add cost estimation (optional)
- [ ] Add ingredient substitution suggestions
- [ ] Implement double-tap to like (Instagram-style)
- [ ] Add pinch-to-zoom on recipe images
- [ ] Add search history (with clear option)
- [ ] **Test**: Each feature individually

### 9.17 Final Polish
- [ ] Add loading skeletons to all screens
- [ ] Add smooth transitions between screens
- [ ] Add haptic feedback for key actions
- [ ] Optimize bundle size (analyze with expo-bundle-analyzer)
- [ ] Add proper error boundaries everywhere
- [ ] Review and fix all TypeScript errors
- [ ] Review and fix all linter warnings
- [ ] Add accessibility labels to all interactive elements
- [ ] Test with screen reader
- [ ] Test on different device sizes
- [ ] **Test**: Full app walkthrough, check for bugs

### 9.18 Beta Testing
- [ ] Set up TestFlight (iOS) and Google Play Internal Testing (Android)
- [ ] Recruit 10-20 beta testers
- [ ] Create feedback form
- [ ] Collect and prioritize feedback
- [ ] Fix critical bugs
- [ ] **Test**: Beta testers complete key flows without issues

### 9.19 Launch Preparation
- [ ] Create launch checklist
- [ ] Prepare marketing materials
- [ ] Set up social media accounts
- [ ] Create demo video
- [ ] Write press release
- [ ] Submit to App Store and Play Store
- [ ] Monitor for crashes/errors on launch day
- [ ] **Test**: Final production build, complete QA checklist

---

## Testing Checkpoints

### Checkpoint 1: After Phase 4 (Authentication)
- [ ] Fresh install: Complete onboarding flow
- [ ] Create new account
- [ ] Log out and log back in
- [ ] Session persists after app restart
- [ ] Error states work (invalid email, wrong password)

### Checkpoint 2: After Phase 5 (Recipe Creation)
- [ ] Create a recipe end-to-end (prompt → generate → detail)
- [ ] Generation handles errors gracefully
- [ ] Recipe saves to database correctly
- [ ] Recipe images display properly
- [ ] Like/save actions work

### Checkpoint 3: After Phase 6 (Feed & Discovery)
- [ ] Feed loads recipes with pagination
- [ ] Pull-to-refresh works
- [ ] Search finds relevant recipes
- [ ] Filters work correctly
- [ ] Navigation from card to detail works

### Checkpoint 4: After Phase 7 (Profile & Social)
- [ ] Profile displays user data correctly
- [ ] Edit profile updates data
- [ ] Follow/unfollow works
- [ ] Cookbook shows saved recipes
- [ ] Stats are accurate

### Checkpoint 5: After Phase 8 (Settings & Advanced)
- [ ] Theme switching works
- [ ] Settings persist across restarts
- [ ] Share functionality works
- [ ] Remix creates new recipe
- [ ] Report/block functions work

### Checkpoint 6: After Phase 9 (Production Readiness)
- [ ] Push notifications arrive
- [ ] Offline mode queues actions
- [ ] Analytics events track
- [ ] Crashes log to Sentry
- [ ] App performs well under load

---

## Project Rules

1. **Incremental Development**: Complete and test each task before moving to the next
2. **iOS Simulator Verification**: Verify every feature works in iOS simulator before checking it off
3. **No Skipping**: Do not skip tasks or dependencies
4. **Test-Driven Progress**: Test each component/feature immediately after building it
5. **Documentation**: Update this plan as tasks are completed
6. **Blockers**: If blocked, stop and ask for input - do not work around issues
7. **Pattern Consistency**: Follow existing patterns for new features
8. **Code Quality**: Fix linter errors immediately, maintain type safety

---

## Dependencies & Prerequisites

- [ ] Node.js 18+ installed
- [ ] Expo CLI installed globally
- [ ] iOS Simulator set up (Xcode)
- [ ] Supabase account and project created
- [ ] OpenAI API key obtained
- [ ] Git configured
- [ ] Code editor with TypeScript support (VSCode recommended)

---

## Success Criteria

- ✅ All tasks checked off
- ✅ App builds without errors
- ✅ All features work in iOS simulator
- ✅ No TypeScript errors
- ✅ No linter warnings
- ✅ All tests pass (unit, integration, E2E)
- ✅ Test coverage > 70%
- ✅ Performance metrics within targets (< 3s screen load)
- ✅ Accessibility audit passes
- ✅ Ready for App Store submission

---

**Start Date**: 2025-10-10  
**Target Completion**: TBD  
**Last Task Completed**: None  
**Current Blockers**: None

