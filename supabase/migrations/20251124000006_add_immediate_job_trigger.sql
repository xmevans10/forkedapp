-- Enable pg_net extension for HTTP calls from database
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Create a settings table to store configuration
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS to prevent public access
ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;

-- No policies means no one (except service_role/postgres) can access it via API
-- This is what we want for security.

-- Insert default settings (will be overridden by actual values)
-- Note: These should be set via Supabase dashboard or environment variables
INSERT INTO app_settings (key, value) VALUES
  ('supabase_url', 'https://xfredxwoohlabzvopfkw.supabase.co'),
  ('service_role_key', 'SET_VIA_DASHBOARD')
ON CONFLICT (key) DO NOTHING;

-- Function to trigger worker Edge Function immediately when job is inserted
CREATE OR REPLACE FUNCTION trigger_process_generation_job()
RETURNS TRIGGER AS $$
DECLARE
  v_supabase_url TEXT;
  v_service_key TEXT;
BEGIN
  -- Get configuration from settings table
  SELECT value INTO v_supabase_url FROM app_settings WHERE key = 'supabase_url';
  SELECT value INTO v_service_key FROM app_settings WHERE key = 'service_role_key';
  
  -- If settings not found, try to get from environment/database settings
  IF v_supabase_url IS NULL THEN
    v_supabase_url := current_setting('app.supabase_url', true);
  END IF;
  
  IF v_service_key IS NULL OR v_service_key = 'SET_VIA_DASHBOARD' THEN
    v_service_key := current_setting('app.service_role_key', true);
  END IF;
  
  -- Only trigger if we have valid configuration
  IF v_supabase_url IS NOT NULL AND v_service_key IS NOT NULL AND v_service_key != 'SET_VIA_DASHBOARD' THEN
    -- Call the Edge Function asynchronously (don't wait for response)
    PERFORM net.http_post(
      url := v_supabase_url || '/functions/v1/process-generation-jobs',
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || v_service_key,
        'Content-Type', 'application/json'
      ),
      body := jsonb_build_object(
        'triggered_by', 'database_trigger',
        'job_id', NEW.id
      )::text
    );
  ELSE
    -- Log warning but don't fail the insert
    RAISE WARNING 'Cannot trigger worker: Supabase URL or service key not configured';
  END IF;
  
  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- Log error but don't fail the insert (cron will pick it up)
    RAISE WARNING 'Failed to trigger worker: %', SQLERRM;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION trigger_process_generation_job IS 'Triggers the process-generation-jobs Edge Function immediately when a job is inserted';

-- Create trigger to fire immediately after job insertion
CREATE TRIGGER on_generation_job_inserted
  AFTER INSERT ON generation_jobs
  FOR EACH ROW
  WHEN (NEW.status = 'pending')
  EXECUTE FUNCTION trigger_process_generation_job();

COMMENT ON TRIGGER on_generation_job_inserted ON generation_jobs IS 'Automatically triggers job processing when a pending job is inserted';
