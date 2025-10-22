# Supabase Database Migrations

This directory contains SQL migration files for the Forked app database schema.

## How to Run Migrations

1. Go to your Supabase project dashboard: https://supabase.com/dashboard
2. Navigate to the SQL Editor
3. Run each migration file **in order**:
   - `001_create_users_table.sql`
   - `002_create_recipes_table.sql`
   - `003_create_social_tables.sql`
   - `004_create_database_functions.sql`
   - `005_create_storage_buckets.sql`

## Database Schema Overview

### Core Tables

**users**
- Extends `auth.users` with profile information
- Fields: username, display_name, avatar_url, bio
- Auto-created via trigger when user signs up

**recipes**
- All recipe data including AI-generated content
- Fields: title, prompt, description, image_url, ingredients (JSONB), steps (JSONB), style, dietary_tags, prep_time, cook_time, servings, is_public
- Full-text search on title and description
- Supports private recipes

### Social Tables

**likes** - Recipe likes from users  
**saves** - Bookmarked recipes  
**follows** - User follow relationships  
**remixes** - Tracks recipe remixes/forks  

### Security

All tables have Row Level Security (RLS) enabled with appropriate policies:
- Public recipes are viewable by everyone
- Users can only modify their own content
- Saves are private (only visible to the user who saved them)
- Likes and follows are public

### Database Functions

**get_recipe_feed(user_id, limit, offset)**
- Returns paginated recipe feed with engagement counts
- Includes like/save status for authenticated users

**get_user_stats(user_id)**
- Returns user statistics (recipe count, followers, following, total likes)

**search_recipes(query, dietary_tags, style, user_id, limit, offset)**
- Full-text search with filters
- Supports dietary restrictions and cuisine style filtering

**get_saved_recipes(user_id, limit, offset)**
- Returns user's bookmarked recipes with author info

### Storage Buckets

**recipe-images**
- Public bucket for recipe photos
- Users can upload/update/delete their own images

**avatars**
- Public bucket for user profile pictures
- Users can manage their own avatars

## Testing Migrations

After running all migrations, test the connection in the app:
1. Open the Forked app
2. Go to the Profile tab
3. Tap "Test Supabase Connection"
4. Should show: "Connected to Supabase successfully"

