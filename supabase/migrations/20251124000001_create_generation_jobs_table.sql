-- Create generation_jobs table for async job processing
-- This table stores AI generation requests and their status for resilient processing

CREATE TABLE IF NOT EXISTS generation_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  job_type TEXT NOT NULL CHECK (job_type IN ('text', 'image')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  
  -- Input data
  prompt TEXT NOT NULL,
  options JSONB DEFAULT '{}'::jsonb, -- Stores imageStyle, dietaryTags, servings, etc.
  
  -- Output data
  result JSONB, -- Stores generated recipe or image URL
  error TEXT,
  
  -- Retry logic
  retry_count INT NOT NULL DEFAULT 0,
  max_retries INT NOT NULL DEFAULT 3,
  next_retry_at TIMESTAMPTZ,
  
  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  
  -- Metadata for debugging
  metadata JSONB DEFAULT '{}'::jsonb
);

-- Indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_generation_jobs_user_id ON generation_jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_generation_jobs_status ON generation_jobs(status);
CREATE INDEX IF NOT EXISTS idx_generation_jobs_next_retry ON generation_jobs(next_retry_at) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_generation_jobs_created_at ON generation_jobs(created_at);
CREATE INDEX IF NOT EXISTS idx_generation_jobs_user_status ON generation_jobs(user_id, status);

-- RLS policies
ALTER TABLE generation_jobs ENABLE ROW LEVEL SECURITY;

-- Users can view their own jobs
CREATE POLICY "Users can view own generation jobs"
  ON generation_jobs
  FOR SELECT
  USING (auth.uid() = user_id);

-- Users can insert their own jobs (via edge function)
CREATE POLICY "Users can insert own generation jobs"
  ON generation_jobs
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Only service role can update jobs (worker function)
CREATE POLICY "Service role can update generation jobs"
  ON generation_jobs
  FOR UPDATE
  USING (auth.role() = 'service_role');

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_generation_jobs_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER generation_jobs_updated_at
  BEFORE UPDATE ON generation_jobs
  FOR EACH ROW
  EXECUTE FUNCTION update_generation_jobs_updated_at();

-- Function to clean up old completed/failed jobs (run via cron)
CREATE OR REPLACE FUNCTION cleanup_old_generation_jobs()
RETURNS void AS $$
BEGIN
  DELETE FROM generation_jobs
  WHERE status IN ('completed', 'failed')
    AND completed_at < NOW() - INTERVAL '7 days';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON TABLE generation_jobs IS 'Stores AI generation jobs for async processing with retry logic';
COMMENT ON COLUMN generation_jobs.options IS 'JSONB storing generation options like imageStyle, dietaryTags, servings, timeTarget';
COMMENT ON COLUMN generation_jobs.result IS 'JSONB storing the generated recipe or image URL';
COMMENT ON COLUMN generation_jobs.metadata IS 'JSONB for debugging info like error traces, retry reasons, etc.';
