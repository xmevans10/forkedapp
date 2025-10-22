-- Add client_temp_id column for idempotent migration inserts
-- Purpose: Track local recipes and prevent duplicate inserts with unique constraint

-- Add column if it doesn't exist
ALTER TABLE recipes ADD COLUMN IF NOT EXISTS client_temp_id text;

-- Create unique constraint to prevent duplicate inserts
-- Note: Using constraint (not index) for duplicate detection on insert
-- Allows NULL values (only migration recipes have client_temp_id)
ALTER TABLE recipes 
ADD CONSTRAINT recipes_user_temp_id_unique 
UNIQUE (user_id, client_temp_id);

-- Add comment for documentation
COMMENT ON COLUMN recipes.client_temp_id IS 'Local temporary ID for tracking migrated recipes. Unique per user.';



