-- Enable pg_cron extension
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Schedule worker to run every minute as fallback
-- This ensures jobs are processed even if the trigger fails or is missed
SELECT cron.schedule(
  'process-generation-jobs-fallback',
  '* * * * *', -- Every minute
  $$
  SELECT net.http_post(
    url := (SELECT value FROM app_settings WHERE key = 'supabase_url') || '/functions/v1/process-generation-jobs',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (SELECT value FROM app_settings WHERE key = 'service_role_key')
    )
  ) AS request_id;
  $$
);
