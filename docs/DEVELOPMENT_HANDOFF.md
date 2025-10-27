# 🎯 **Forked App - Development Handoff**

## **Project Overview**
You are continuing development on **"Forked"** - an AI-powered visual recipe social platform for mobile using React Native + Expo. The app allows users to generate, share, remix, and explore recipes using AI (GPT-4o for text, DALL-E 3 for images).

---

## **🚨 CRITICAL ISSUE - MUST FIX FIRST**

**Signup Screen is Blank!** The user just showed a screenshot where the signup screen displays only the header ("Create Account" with back button) but **all form content is missing** - the entire screen below the header is a gray/white blank area. This is a show-stopper bug that must be fixed before proceeding.

**Screenshot Evidence:**
- Header visible: "Create Account" centered, back arrow on left
- Everything below header: Complete blank gray area
- No email, username, password fields visible
- No button or links visible

**Expected Content (from code):**
- Email input field
- Username input field  
- Password input field
- Confirm Password input field
- "Create Account" button
- "Already have an account? Sign In" link

**Likely Causes:**
1. React component rendering error (check console logs)
2. ScrollView content not displaying
3. Color mismatch (content might be white-on-white)
4. Flexbox layout issue pushing content off-screen
5. Hot reload cache issue

**Immediate Actions:**
1. Check terminal for React errors/warnings
2. Check `app/signup.tsx` lines 159-300 (form content)
3. Try full restart: `pkill -f "expo start" && npx expo start --ios --clear --reset-cache`
4. Verify `login.tsx` has same issue or is working
5. Check if content is rendering but invisible (inspect element styles)

---

## **Current Status: Phase 4 Complete (with critical bug ⚠️)**

### **What's Been Completed:**

#### ✅ **Phase 1: Project Setup & Configuration**
- Expo project initialized with TypeScript
- Dependencies installed: `react-native`, `expo-router`, `nativewind@^4.0.0`, `tailwindcss@^3.4.0`, `zustand`, `@supabase/supabase-js`, `expo-secure-store`, `lucide-react-native`, `@expo-google-fonts/dm-sans`
- Environment variables configured in `.env.local`:
  - `EXPO_PUBLIC_SUPABASE_URL`
  - `EXPO_PUBLIC_SUPABASE_ANON_KEY`
  - `OPENAI_API_KEY` (not yet integrated)
- Git repository initialized
- Path aliases configured in `tsconfig.json` and `babel.config.js`:
  - `@components` → `components`
  - `@stores` → `stores`
  - `@services` → `services`
  - `@types` → `types`
  - `@constants` → `constants`
  - `@contexts` → `contexts`
  - `@utils` → `utils`
  - `@hooks` → `hooks`

#### ✅ **Phase 2: Design System & Base Components**
- **Typography System**: Custom `Text` component with DM Sans font (Regular 400, Medium 500, Bold 700)
- **Theme System**: 
  - `ThemeContext` with `ThemeProvider` and `useTheme` hook
  - Persistent storage via `expo-secure-store`
  - System theme detection via `Appearance` API
  - Toggle between light/dark modes
- **Color Palette** (`constants/colors.ts`):
  - Light: `#F8F8F8` background, `#1A1A1A` text, `#7C5CFF` accent
  - Dark: `#121212` background, `#FFFFFF` text, `#9D7FFF` accent
- **15 Base UI Components** in `components/base/`:
  - `Text`, `Button`, `Input`, `TextArea`, `Card`, `Chip`, `Avatar`, `Badge`, `Divider`
  - `Skeleton`, `Spinner`, `EmptyState`, `ErrorState`
- **Navigation**: 
  - Expo Router with file-based routing
  - Bottom tabs: Home (`feed`), Create, Explore, Profile
  - Stack screens: Login, Signup, Recipe Detail, Settings, etc.
  - File structure: `app/(tabs)/` for tabbed screens, `app/` for modals/auth

#### ✅ **Phase 3: Database & Backend**
- **Supabase Integration**: 
  - Client initialized in `services/supabase.ts`
  - Connection tested successfully
  - Project ID: `xfredxwoohlabzvopfkw`
- **Database Schema Deployed** (via Supabase MCP functions):
  - **6 Tables**: `users`, `recipes`, `likes`, `saves`, `follows`, `remixes`
  - **RLS Policies**: All tables have Row-Level Security enabled
  - **4 Functions**: 
    - `get_recipe_feed(user_id, page_limit, page_offset)` - Paginated feed with likes/saves
    - `get_user_stats(user_id)` - Follower/following/recipe counts
    - `search_recipes(search_query, diet_tags, page_limit, page_offset)` - Full-text search
    - `get_saved_recipes(user_id, page_limit, page_offset)` - User's saved recipes
  - **2 Storage Buckets**: 
    - `avatars` - Public, RLS for upload/delete
    - `recipe-images` - Public, RLS for upload/delete
  - **Trigger**: `create_user_profile()` - Auto-creates `public.users` entry on `auth.users` signup
- **Migration Files**: All 5 migrations in `supabase/migrations/`:
  - `001_create_users_table.sql`
  - `002_create_recipes_table.sql`
  - `003_create_social_tables.sql`
  - `004_create_database_functions.sql`
  - `005_create_storage_buckets.sql`

#### ✅ **Phase 4: Authentication System**
- **Auth Service** (`services/auth.ts`):
  - `signUp(email, password, username, displayName?)` - Creates account with metadata
  - `signIn(email, password)` - Email/password login
  - `signOut()` - Signs out and clears session
  - `getCurrentUser()` - Fetches auth user + public profile
  - `updateProfile(userId, updates)` - Updates public.users
  - `updateEmail(newEmail)` - Updates auth email (requires verification)
  - `updatePassword(newPassword)` - Updates password
  - `resetPassword(email)` - Sends password reset email
- **Auth Store** (`stores/authStore.ts`):
  - Zustand store managing: `user`, `session`, `isLoading`, `isAuthenticated`, `isInitialized`
  - Session persistence via `expo-secure-store` (key: `supabase.session`)
  - `onAuthStateChange` listener for real-time auth state updates
  - Auto-initialization on app startup
- **Protected Navigation** (`app/_layout.tsx`):
  - Initializes auth store on mount
  - Redirects to `/login` if unauthenticated and accessing `(tabs)`
  - Allows authenticated users to access all routes
- **Login Screen** (`app/login.tsx`):
  - Email + Password fields with validation
  - "Forgot password?" link (shows alert, not yet functional)
  - "Create Account" link → navigates to `/signup`
  - Error handling with user-friendly messages
  - Clean, modern UI matching reference design
- **Signup Screen** (`app/signup.tsx`):
  - Email, Username, Password, Confirm Password fields with validation
  - Username regex: `^[a-zA-Z0-9_]{3,20}$`
  - Password min 6 characters
  - "Already have an account? Sign In" link
  - Success alert with email verification reminder
  - ⚠️ **CURRENTLY BROKEN** - form content not rendering (see CRITICAL ISSUE above)

### **Current UI State (Login Screen - Working):**
```
✅ Header: Back button (24px chevron, left), "Log In" title (24px bold, centered), 40px top padding
✅ Form: 40px top spacing, consistent 24px margins between fields
✅ Input fields: 54px height (17px vertical padding), 12px radius, light gray background
✅ Button: 56px height (18px vertical padding), 16px radius, accent purple, 18px bold text
✅ Background: Consistent off-white throughout (KeyboardAvoidingView fix applied)
✅ Layout: Three-section header (back button, title, spacer) with space-between
```

### **Current UI State (Signup Screen - BROKEN ⚠️):**
```
⚠️ Header: Visible and working
⚠️ Form content: COMPLETELY MISSING - blank gray/white screen
⚠️ No inputs, buttons, or links visible
⚠️ Must debug and fix before proceeding
```

---

## **Tech Stack**

### **Core:**
- **React Native** + **Expo SDK 52** (managed workflow)
- **Expo Router** (file-based navigation)
- **TypeScript** (strict mode)
- **NativeWind v4** (Tailwind CSS for RN) with **Tailwind CSS v3**

### **State Management:**
- **Zustand** (auth store, will expand to recipe/feed stores)

### **Backend:**
- **Supabase** (auth, database, storage)
- **OpenAI API** (not yet integrated):
  - GPT-4o for recipe generation
  - DALL-E 3 (Image Gen 4o) for recipe images

### **UI/Styling:**
- **DM Sans** font family (via `@expo-google-fonts/dm-sans`)
- **Lucide React Native** icons
- **react-native-safe-area-context** for safe areas
- Custom design system with light/dark themes

### **Storage:**
- **expo-secure-store** (session persistence, sensitive data)

### **Development:**
- **babel-plugin-module-resolver** (path alias support in Metro)
- **iOS Simulator** for testing

---

## **Project Structure**

```
forkedapp2/
├── app/
│   ├── (tabs)/
│   │   ├── _layout.tsx          # Bottom tab navigator
│   │   ├── index.tsx            # Root redirector (→ feed or login)
│   │   ├── feed.tsx             # Home/Feed screen (placeholder)
│   │   ├── create.tsx           # Create recipe screen (placeholder)
│   │   ├── explore.tsx          # Explore screen (placeholder)
│   │   └── profile.tsx          # Profile screen (has old auth test UI)
│   ├── _layout.tsx              # Root layout with auth initialization
│   ├── login.tsx                # Login screen (WORKING ✅)
│   └── signup.tsx               # Signup screen (BROKEN ⚠️)
├── components/
│   └── base/
│       ├── Text.tsx, Button.tsx, Input.tsx, TextArea.tsx
│       ├── Card.tsx, Chip.tsx, Avatar.tsx, Badge.tsx, Divider.tsx
│       ├── Skeleton.tsx, Spinner.tsx, EmptyState.tsx, ErrorState.tsx
│       └── index.ts             # Barrel export
├── constants/
│   ├── colors.ts                # Light/dark color schemes
│   ├── typography.ts            # Font sizes, families
│   └── config.ts                # Env variable exports
├── contexts/
│   ├── ThemeContext.tsx         # Theme provider and hook
│   └── index.ts
├── services/
│   ├── supabase.ts              # Supabase client + testConnection()
│   ├── auth.ts                  # Auth service functions
│   └── index.ts
├── stores/
│   ├── authStore.ts             # Zustand auth store
│   └── index.ts
├── types/
│   ├── database.ts              # Supabase table types
│   └── index.ts
├── supabase/
│   └── migrations/              # 5 SQL migration files (all deployed)
├── .env.local                   # Environment variables (gitignored)
├── .env.example                 # Example env file
├── babel.config.js              # Babel with module-resolver plugin
├── metro.config.js              # Metro with NativeWind wrapper
├── tailwind.config.js           # Tailwind v3 config
├── global.css                   # NativeWind CSS imports
├── tsconfig.json                # TypeScript with path aliases
├── package.json                 # Dependencies
├── TECHNICAL_PLAN.md            # 9-phase plan, 200+ tasks, tracks progress
├── PROJECT_RULES.md             # Development protocols
└── DEVELOPMENT_HANDOFF.md       # This file
```

---

## **Next Steps (Phase 5+)**

### **Immediate Priority:**
1. **🚨 FIX SIGNUP SCREEN** - Debug why form content isn't rendering
2. Verify login screen still works
3. Test full auth flow (signup → email verification → login → access tabs)

### **Phase 5: User Profile & Settings**
- Profile screen redesign (view own profile)
- Settings screen (theme toggle, account management)
- Edit profile (display name, bio, avatar upload)
- View other users' profiles

### **Phase 6: Recipe Feed**
- Implement `feed.tsx` with infinite scroll
- Use `get_recipe_feed()` function
- Recipe card component (image, title, user, likes, saves)
- Pull-to-refresh
- Like/save interactions

### **Phase 7: Recipe Creation**
- Implement `create.tsx` with prompt input
- OpenAI GPT-4o integration for recipe generation
- DALL-E 3 integration for image generation
- Save to Supabase (recipes table + storage)
- Loading states with generation progress

### **Phase 8: Recipe Detail & Interactions**
- Recipe detail screen (full recipe view)
- Ingredients and steps display
- Like/save/remix actions
- Comment system (if time permits)

### **Phase 9: Explore & Search**
- Implement `explore.tsx` with search
- Use `search_recipes()` function
- Filter by dietary tags
- Trending/popular recipes

---

## **Important Files to Review First**

1. **`app/signup.tsx`** (lines 159-300) - Check why form content isn't rendering
2. **`app/login.tsx`** - Compare with signup to identify differences
3. **`app/_layout.tsx`** - Auth initialization and navigation logic
4. **`stores/authStore.ts`** - Auth state management
5. **`services/auth.ts`** - Auth service functions
6. **`TECHNICAL_PLAN.md`** - Full project plan with task tracking

---

## **Development Protocols (from PROJECT_RULES.md)**

### **Critical Rules:**
1. **Plan First**: Present a plan and await approval before implementing changes
2. **Incremental Testing**: Test each change in iOS simulator before proceeding
3. **No Skipping Ahead**: Don't move to next task until current task is fully functional
4. **Follow Patterns**: Reuse existing code patterns (naming, structure, testing)
5. **Atomic Changes**: Make small, incremental edits
6. **No Temp Files Outside /temp**: Only create temp files in `project_root/temp/`

### **Testing Standards:**
- Run in iOS simulator after each meaningful change
- Fix linter errors immediately
- Test authentication flow end-to-end
- Verify light/dark theme switching
- Check for console errors/warnings

---

## **Environment Setup**

### **Supabase Credentials** (from `.env.local`):
```
EXPO_PUBLIC_SUPABASE_URL=https://xfredxwoohlabzvopfkw.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...
OPENAI_API_KEY=sk-proj-...
```

### **Running the App:**
```bash
# Start Expo with clear cache
npx expo start --ios --clear --reset-cache

# Kill existing Expo process
pkill -f "expo start"

# Check running processes
ps aux | grep "expo start" | grep -v grep
```

---

## **Known Issues & Gotchas**

1. **🚨 Signup Screen Blank** - Form content not rendering (PRIORITY 1)
2. **Metro Cache Issues** - Sometimes requires `--clear --reset-cache` to pick up changes
3. **NativeWind v4 + Tailwind v3** - Must use Tailwind v3, not v4 (incompatibility)
4. **Path Aliases** - Require both `tsconfig.json` AND `babel-plugin-module-resolver` for Metro
5. **Session Persistence** - Sessions stored in `expo-secure-store` with key `supabase.session`
6. **RLS Policies** - All database queries require authentication (except public reads)
7. **Email Verification** - Supabase sends verification emails, but app doesn't handle deep links yet

---

## **Testing Checklist (Once Signup is Fixed)**

- [ ] Signup flow creates user in `auth.users` AND `public.users`
- [ ] Login with valid credentials navigates to `(tabs)/feed`
- [ ] Invalid login shows error message
- [ ] Session persists after app restart
- [ ] Sign out clears session and redirects to login
- [ ] Unauthenticated users can't access `(tabs)` routes
- [ ] Light/dark theme toggle works on all screens
- [ ] Back button on login/signup navigates correctly

---

## **Context for Next Model**

You are picking up where the previous model left off. The user just showed you a screenshot of the signup screen which is completely blank except for the header. This is a critical bug that's blocking progress. 

The login screen appears to be working fine with the same styling approach, so the issue is specific to the signup screen. The code exists (check `app/signup.tsx`), but it's not rendering.

**Your first task is to:**
1. Debug why signup screen content is missing
2. Fix the rendering issue
3. Verify both login and signup screens work
4. Test the full auth flow
5. Then continue with Phase 5 (User Profile & Settings)

The user follows strict development protocols - **always present a plan before implementing**, test each change in the iOS simulator, and don't proceed until the current task is fully functional.

Good luck! 🚀

---

**End of Handoff**

