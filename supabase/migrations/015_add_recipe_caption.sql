-- Migration: Add caption field to recipes table
-- Purpose: Support short user-authored captions for recipes
-- Date: 2025-01-19

-- Add caption column (nullable for backward compatibility)
ALTER TABLE recipes ADD COLUMN IF NOT EXISTS caption TEXT;

-- Add GIN index for full-text search on captions
CREATE INDEX IF NOT EXISTS idx_recipes_caption 
ON recipes USING gin(to_tsvector('english', caption));

-- Add comment for documentation
COMMENT ON COLUMN recipes.caption IS 'Short user-authored caption for the recipe (max 200 chars)';

