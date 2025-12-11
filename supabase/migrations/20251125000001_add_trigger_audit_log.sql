-- Add audit logging for trigger execution visibility
-- This enables debugging why generation job triggers fail to call the worker

-- Create audit table for trigger execution tracking
CREATE TABLE IF NOT EXISTS trigger_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  job_id uuid,
  event_type text NOT NULL,
  details jsonb,
  success boolean
);

-- Add index on job_id for efficient lookups
CREATE INDEX IF NOT EXISTS idx_trigger_audit_log_job_id ON trigger_audit_log (job_id);

-- Enable RLS but allow service role access (since trigger runs as SECURITY DEFINER)
ALTER TABLE trigger_audit_log ENABLE ROW LEVEL SECURITY;

-- Allow service role to insert audit logs
CREATE POLICY "Service role can insert audit logs" ON trigger_audit_log
  FOR INSERT
  TO service_role
  WITH CHECK (true);

-- Allow service role to read audit logs for debugging
CREATE POLICY "Service role can read audit logs" ON trigger_audit_log
  FOR SELECT
  TO service_role
  USING (true);

-- Instrument trigger_process_generation_job() with audit logging
CREATE OR REPLACE FUNCTION trigger_process_generation_job()
RETURNS TRIGGER AS $$
DECLARE
  v_supabase_url TEXT;
  v_service_key TEXT;
  v_request_id uuid;
BEGIN
  -- Log trigger entry
  INSERT INTO trigger_audit_log (job_id, event_type, details, success)
  VALUES (NEW.id, 'trigger_fired', jsonb_build_object('trigger_name', 'on_generation_job_inserted'), true);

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

  -- Log configuration load result
  INSERT INTO trigger_audit_log (job_id, event_type, details, success)
  VALUES (NEW.id, 'config_loaded', jsonb_build_object(
    'supabase_url_present', v_supabase_url IS NOT NULL,
    'service_key_present', v_service_key IS NOT NULL AND v_service_key != 'SET_VIA_DASHBOARD'
  ), v_supabase_url IS NOT NULL AND v_service_key IS NOT NULL AND v_service_key != 'SET_VIA_DASHBOARD');

  -- Only trigger if we have valid configuration
  IF v_supabase_url IS NOT NULL AND v_service_key IS NOT NULL AND v_service_key != 'SET_VIA_DASHBOARD' THEN
    -- Call the Edge Function asynchronously (don't wait for response)
    -- Capture the request_id for correlation
    SELECT net.http_post(
      url := v_supabase_url || '/functions/v1/process-generation-jobs',
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || v_service_key,
        'Content-Type', 'application/json'
      ),
      body := jsonb_build_object(
        'triggered_by', 'database_trigger',
        'job_id', NEW.id
      )::text
    ) INTO v_request_id;

    -- Log successful HTTP attempt
    INSERT INTO trigger_audit_log (job_id, event_type, details, success)
    VALUES (NEW.id, 'http_post_attempt', jsonb_build_object(
      'request_id', v_request_id,
      'url', v_supabase_url || '/functions/v1/process-generation-jobs'
    ), v_request_id IS NOT NULL);

  ELSE
    -- Log warning about missing config but don't fail the insert
    INSERT INTO trigger_audit_log (job_id, event_type, details, success)
    VALUES (NEW.id, 'config_missing', jsonb_build_object(
      'supabase_url', v_supabase_url,
      'service_key_set', v_service_key IS NOT NULL AND v_service_key != 'SET_VIA_DASHBOARD'
    ), false);

    RAISE WARNING 'Cannot trigger worker: Supabase URL or service key not configured';
  END IF;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- Log error but don't fail the insert (cron will pick it up)
    INSERT INTO trigger_audit_log (job_id, event_type, details, success)
    VALUES (NEW.id, 'error', jsonb_build_object(
      'sqlstate', SQLSTATE,
      'sqlerrm', SQLERRM,
      'sqlerrd', SQLERRD
    ), false);

    RAISE WARNING 'Failed to trigger worker: %', SQLERRM;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION trigger_process_generation_job IS 'Triggers the process-generation-jobs Edge Function immediately when a job is inserted, with full audit logging';

COMMENT ON TABLE trigger_audit_log IS 'Audit log for database trigger executions, enabling visibility into trigger failures and HTTP call attempts';









