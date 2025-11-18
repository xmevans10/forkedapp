-- Fix comments RLS policy to ensure authenticated users can insert comments
-- This migration ensures the INSERT policy is properly configured

-- Drop existing policy if it exists (to recreate with correct configuration)
DROP POLICY IF EXISTS "Authenticated users can create comments" ON public.comments;

-- Recreate the INSERT policy with explicit TO authenticated clause
-- This ensures authenticated users can insert comments where user_id matches auth.uid()
CREATE POLICY "Authenticated users can create comments"
  ON public.comments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.recipes
      WHERE recipes.id = comments.recipe_id
    )
  );

-- Ensure RLS is enabled
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;


