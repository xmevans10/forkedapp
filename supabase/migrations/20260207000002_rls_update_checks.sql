-- Harden UPDATE policies with WITH CHECK guards
-- 2026-02-07

-- Users table: prevent changing profile ownership
ALTER POLICY "Users can update own profile"
  ON public.users
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Recipes: prevent transferring ownership
ALTER POLICY "Users can update own recipes"
  ON public.recipes
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Recipe sessions: prevent transferring ownership
ALTER POLICY "Users can update own cooking sessions"
  ON public.recipe_sessions
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Recipe completion events: prevent transferring ownership
ALTER POLICY "Users can update own completion events"
  ON public.recipe_completion_events
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- User preferences: prevent transferring ownership
ALTER POLICY "Users can update their own preferences"
  ON public.user_preferences
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
