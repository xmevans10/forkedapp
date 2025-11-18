-- Add username change tracking to users table
-- Enforces 1 username change per month limit

ALTER TABLE public.users
ADD COLUMN IF NOT EXISTS last_username_change_at TIMESTAMPTZ;

-- Add index for performance
CREATE INDEX IF NOT EXISTS users_last_username_change_at_idx 
ON public.users(last_username_change_at);

-- Add comment
COMMENT ON COLUMN public.users.last_username_change_at IS 'Timestamp of last username change. Users can change username once per month.';










