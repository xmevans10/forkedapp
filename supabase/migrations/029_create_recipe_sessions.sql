-- Create recipe sessions table for cooking mode persistence
-- Tracks cooking progress, completion, and analytics

CREATE TABLE IF NOT EXISTS public.recipe_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  recipe_id UUID NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  current_step INTEGER NOT NULL DEFAULT 0,
  completed_steps JSONB DEFAULT '[]'::jsonb, -- Array of completed step indices
  started_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  completed_at TIMESTAMPTZ,
  duration INTEGER, -- Duration in seconds
  origin TEXT, -- Where the cooking session was started from (e.g., 'feed', 'cookbook', 'deep_link')
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS recipe_sessions_user_id_idx ON public.recipe_sessions(user_id);
CREATE INDEX IF NOT EXISTS recipe_sessions_recipe_id_idx ON public.recipe_sessions(recipe_id);
CREATE INDEX IF NOT EXISTS recipe_sessions_completed_at_idx ON public.recipe_sessions(completed_at);
CREATE INDEX IF NOT EXISTS recipe_sessions_user_recipe_idx ON public.recipe_sessions(user_id, recipe_id);

-- Enable Row Level Security
ALTER TABLE public.recipe_sessions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for recipe_sessions
-- Users can only access their own cooking sessions
CREATE POLICY "Users can view own cooking sessions"
  ON public.recipe_sessions
  FOR SELECT
  USING (auth.uid() = user_id);

-- Users can create their own cooking sessions
CREATE POLICY "Users can create own cooking sessions"
  ON public.recipe_sessions
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own cooking sessions
CREATE POLICY "Users can update own cooking sessions"
  ON public.recipe_sessions
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Users can delete their own cooking sessions
CREATE POLICY "Users can delete own cooking sessions"
  ON public.recipe_sessions
  FOR DELETE
  USING (auth.uid() = user_id);

-- Updated timestamp trigger
CREATE TRIGGER update_recipe_sessions_updated_at
  BEFORE UPDATE ON public.recipe_sessions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();







