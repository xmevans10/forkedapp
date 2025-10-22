-- Add difficulty column to recipes table
-- This allows AI to auto-assign difficulty during generation

ALTER TABLE recipes 
ADD COLUMN IF NOT EXISTS difficulty VARCHAR(20) CHECK (difficulty IN ('easy', 'medium', 'hard'));

-- Set default difficulty for existing recipes
UPDATE recipes 
SET difficulty = 'medium' 
WHERE difficulty IS NULL;

-- Add index for better query performance
CREATE INDEX IF NOT EXISTS idx_recipes_difficulty ON recipes(difficulty);

-- Add comment for documentation
COMMENT ON COLUMN recipes.difficulty IS 'Recipe difficulty level: easy, medium, or hard. Auto-assigned by AI during generation.';


