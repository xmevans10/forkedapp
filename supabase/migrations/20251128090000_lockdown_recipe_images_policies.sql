-- Tighten recipe-images storage policies so only owners or service role can mutate files

-- Drop existing permissive policies
DROP POLICY IF EXISTS "Authenticated users can upload recipe images" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own recipe images" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own recipe images" ON storage.objects;

-- Helper predicate: allow owner or service role when operating inside recipe-images bucket
CREATE POLICY "Authenticated users can upload recipe images"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'recipe-images'
  AND (
    auth.uid()::text = (storage.foldername(name))[1]
    OR auth.jwt()->>'role' = 'service_role'
  )
);

CREATE POLICY "Users can update their own recipe images"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'recipe-images'
  AND (
    auth.uid()::text = (storage.foldername(name))[1]
    OR auth.jwt()->>'role' = 'service_role'
  )
)
WITH CHECK (
  bucket_id = 'recipe-images'
  AND (
    auth.uid()::text = (storage.foldername(name))[1]
    OR auth.jwt()->>'role' = 'service_role'
  )
);

CREATE POLICY "Users can delete their own recipe images"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'recipe-images'
  AND (
    auth.uid()::text = (storage.foldername(name))[1]
    OR auth.jwt()->>'role' = 'service_role'
  )
);
