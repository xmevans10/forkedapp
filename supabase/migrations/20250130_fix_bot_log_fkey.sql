-- Fix foreign key constraint to allow recipe deletion
-- This preserves bot generation logs while allowing recipes to be deleted

ALTER TABLE bot_generation_log
DROP CONSTRAINT IF EXISTS bot_generation_log_recipe_id_fkey;

ALTER TABLE bot_generation_log
ADD CONSTRAINT bot_generation_log_recipe_id_fkey
FOREIGN KEY (recipe_id)
REFERENCES recipes(id)
ON DELETE SET NULL;









