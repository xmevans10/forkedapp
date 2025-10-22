-- Add performance indexes for recipe queries
-- Purpose: Prevent timeouts and enable fast filtered queries

-- Composite index for user's published recipes (most common query)
-- Supports: WHERE user_id = ? AND is_public = true ORDER BY created_at DESC
create index concurrently if not exists recipes_user_pub_created_idx
  on recipes (user_id, is_public, created_at desc);

-- Index for all user recipes sorted by date
-- Supports: WHERE user_id = ? ORDER BY created_at DESC
create index concurrently if not exists recipes_user_created_idx
  on recipes (user_id, created_at desc);

-- Add comments for documentation
comment on index recipes_user_pub_created_idx is 'Optimizes user published recipes queries';
comment on index recipes_user_created_idx is 'Optimizes all user recipes queries';



