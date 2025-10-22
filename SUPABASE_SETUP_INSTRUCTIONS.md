# 🗄️ Supabase Database Setup Instructions

## Overview

Your Forked app is now ready to connect to Supabase! The database schema has been designed with 5 comprehensive SQL migration files.

---

## 📋 Quick Setup Steps

### 1. Open Supabase Dashboard

Go to: https://supabase.com/dashboard/project/xfredxwoohlabzvopfkw

### 2. Navigate to SQL Editor

Click on "SQL Editor" in the left sidebar

### 3. Run Migrations in Order

**IMPORTANT**: Run each migration in the exact order listed below. Copy and paste the entire content of each file into the SQL Editor and click "Run".

#### Migration 1: Users Table
- **File**: `supabase/migrations/001_create_users_table.sql`
- **Creates**: Users table, RLS policies, auto-profile trigger
- Click "Run" and verify success ✅

#### Migration 2: Recipes Table
- **File**: `supabase/migrations/002_create_recipes_table.sql`
- **Creates**: Recipes table with JSONB fields, full-text search indexes, RLS policies
- Click "Run" and verify success ✅

#### Migration 3: Social Tables
- **File**: `supabase/migrations/003_create_social_tables.sql`
- **Creates**: Likes, saves, follows, remixes tables with RLS policies
- Click "Run" and verify success ✅

#### Migration 4: Database Functions
- **File**: `supabase/migrations/004_create_database_functions.sql`
- **Creates**: Helper functions for recipe feed, user stats, search, saved recipes
- Click "Run" and verify success ✅

#### Migration 5: Storage Buckets
- **File**: `supabase/migrations/005_create_storage_buckets.sql`
- **Creates**: Storage buckets for recipe images and user avatars with baseline policies
- Click "Run" and verify success ✅

#### Migration 6: Tighten Storage Policies
- **File**: `supabase/migrations/20250117090000_tighten_storage_policies.sql`
- **Updates**: Enforces per-user folder prefixes (`<user_id>/…`) for avatar and recipe image uploads
- Click "Run" and verify success ✅

#### Migration 7: Recipe Metadata Fields
- **File**: `supabase/migrations/014_add_recipe_metadata_fields.sql`
- **Adds**: `meal_type`, `spice_level`, `course_type`, `custom_tags` columns and supporting indexes
- Click "Run" and verify success ✅

---

## ✅ Verify Setup

After running all migrations:

1. Open the Forked app in your iOS simulator
2. Navigate to the **Profile** tab
3. Tap **"Test Supabase Connection"** button
4. You should see: **"Connected to Supabase successfully"** ✅

---

## 📊 Database Schema Summary

### Core Tables

| Table | Purpose | Key Features |
|-------|---------|--------------|
| **users** | User profiles | Auto-created on signup, RLS enabled |
| **recipes** | All recipe data | JSONB ingredients/steps, full-text search |
| **likes** | Recipe likes | Unique per user/recipe |
| **saves** | Bookmarked recipes | Private to user |
| **follows** | User relationships | Follower/following |
| **remixes** | Recipe forks | Tracks recipe lineage |

### Database Functions

| Function | Purpose |
|----------|---------|
| `get_recipe_feed()` | Paginated feed with engagement counts |
| `get_user_stats()` | User statistics dashboard |
| `search_recipes()` | Full-text search with filters |
| `get_saved_recipes()` | User's bookmarked recipes |

### Storage Buckets

| Bucket | Purpose | Access |
|--------|---------|--------|
| **recipe-images** | Recipe photos | Public read, authenticated write (files must be stored under `<user_id>/...`) |
| **avatars** | Profile pictures | Public read, user-specific write (store under `<user_id>/...`) |

> ⚠️ **Important:** When uploading files, always prefix the path with the authenticated user’s UUID (e.g. `user-id/avatar.png`). The storage policies will reject writes that do not follow this convention.

---

## 🔒 Security Features

✅ **Row Level Security (RLS)** enabled on all tables  
✅ **Public recipes** viewable by everyone  
✅ **Private recipes** only visible to owner  
✅ **User saves** are private  
✅ **Storage policies** enforce user-specific access  
✅ **Auto-updated timestamps** on all modifications  

---

## 🎯 Next Steps After Setup

Once migrations are complete:

1. ✅ Verify connection in app
2. Test user signup flow (Phase 4)
3. Implement recipe creation (Phase 5)
4. Build social features (Phase 6)

### Environment Verification
- Open the in-app **Diagnostics** screen to confirm the Supabase project reference and anonymous key match `xfredxwoohlabzvopfkw`.
- Run through the checklist in `docs/runbooks/env-verification.md` to ensure Gemini keys, deep-link scheme, and Metro cache are all configured correctly.

### Automation Secrets
- Store `SUPABASE_SERVICE_ROLE_KEY` securely (e.g., Supabase dashboard → Project Settings → API)
- Configure bot automation (`scripts/bot-recipe-generator.ts`, `supabase/functions/bot-recipe-poster`) with that service role key
- Never embed the service role key in client-shipped bundles or commit it to source control

---

## 🐛 Troubleshooting

### "Table already exists" Error
- This is safe to ignore - the migrations use `CREATE TABLE IF NOT EXISTS`
- Continue to the next migration

### "Function already exists" Error
- The migrations use `CREATE OR REPLACE FUNCTION`
- This will update the function if it exists

### Storage Bucket Error
- The migrations use `ON CONFLICT DO NOTHING`
- Safe to ignore if buckets already exist

### Connection Still Fails After Migrations
1. Check that all 5 migrations ran successfully
2. Verify no red error messages in SQL Editor
3. Try the connection test again
4. Check Supabase project status (should be "Active")

---

## 📝 TypeScript Types

All database types are defined in:
- `types/database.ts` - Complete type definitions
- `types/index.ts` - Re-exports for easy importing

Use them like:
```typescript
import { Recipe, User, RecipeFeedItem } from '@types';
```

---

**Need help?** Check the `supabase/README.md` for more detailed information.
