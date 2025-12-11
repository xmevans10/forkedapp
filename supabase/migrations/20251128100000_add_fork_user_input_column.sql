-- Add fork_user_input column to recipes table
-- This stores only what the user typed when forking a recipe
-- (separate from the full generated prompt)

ALTER TABLE recipes
ADD COLUMN IF NOT EXISTS fork_user_input TEXT;

-- Add comment explaining the column
COMMENT ON COLUMN recipes.fork_user_input IS 'Stores the user''s original fork input text (what they typed to modify the recipe), separate from the full generated prompt';






