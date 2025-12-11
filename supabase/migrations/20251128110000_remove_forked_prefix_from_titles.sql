-- Remove "Forked" prefix from existing recipe titles
-- This migration cleans up titles that were previously generated with the "Forked" prefix

UPDATE recipes
SET title = TRIM(REPLACE(title, 'Forked ', ''))
WHERE title ILIKE 'Forked %';





