-- Create recipe completion events table for tracking cooking history
-- Stores historical completion data synced from mobile clients

CREATE TABLE IF NOT EXISTS public.recipe_completion_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  recipe_id UUID NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  completed_at TIMESTAMPTZ NOT NULL,
  duration_ms INTEGER NOT NULL,
  source TEXT DEFAULT 'local',
  history_id TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Add unique constraint to prevent duplicate completions (user, recipe, completed_at)
ALTER TABLE public.recipe_completion_events
  ADD CONSTRAINT recipe_completion_events_unique_completion
  UNIQUE (user_id, recipe_id, completed_at);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS recipe_completion_events_user_id_idx ON public.recipe_completion_events(user_id);
CREATE INDEX IF NOT EXISTS recipe_completion_events_recipe_id_idx ON public.recipe_completion_events(recipe_id);
CREATE INDEX IF NOT EXISTS recipe_completion_events_completed_at_idx ON public.recipe_completion_events(completed_at);
CREATE INDEX IF NOT EXISTS recipe_completion_events_user_completed_at_idx ON public.recipe_completion_events(user_id, completed_at);

-- Enable Row Level Security
ALTER TABLE public.recipe_completion_events ENABLE ROW LEVEL SECURITY;

-- RLS Policies for recipe_completion_events
-- Users can only view their own completion events
CREATE POLICY "Users can view own completion events"
  ON public.recipe_completion_events
  FOR SELECT
  USING (auth.uid() = user_id);

-- Users can create their own completion events
CREATE POLICY "Users can create own completion events"
  ON public.recipe_completion_events
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own completion events
CREATE POLICY "Users can update own completion events"
  ON public.recipe_completion_events
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Users can delete their own completion events
CREATE POLICY "Users can delete own completion events"
  ON public.recipe_completion_events
  FOR DELETE
  USING (auth.uid() = user_id);

