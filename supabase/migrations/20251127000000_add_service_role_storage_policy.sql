-- Add explicit service role storage policies for Edge Functions
-- This ensures process-generation-jobs can upload Flux images to the recipe-images bucket

-- Service role can upload recipe images (for Edge Functions)
CREATE POLICY "Service role can upload recipe images"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'recipe-images'
  AND auth.jwt()->>'role' = 'service_role'
);

-- Service role can update recipe images (for upsert operations)
CREATE POLICY "Service role can update recipe images"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'recipe-images'
  AND auth.jwt()->>'role' = 'service_role'
);

-- Service role can delete recipe images (for cleanup/error handling)
CREATE POLICY "Service role can delete recipe images"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'recipe-images'
  AND auth.jwt()->>'role' = 'service_role'
);








