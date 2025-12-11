-- Improve trigger instrumentation with correlation tokens and stricter error handling
CREATE OR REPLACE FUNCTION trigger_process_generation_job()
RETURNS TRIGGER AS $$
DECLARE
  v_supabase_url TEXT;
  v_service_key TEXT;
  v_request_id BIGINT;
  v_trigger_token UUID := gen_random_uuid();
  v_service_key_ready BOOLEAN;
BEGIN
  -- Log trigger entry
  INSERT INTO trigger_audit_log (job_id, event_type, details, success)
  VALUES (NEW.id, 'trigger_fired', jsonb_build_object('trigger_name', 'on_generation_job_inserted'), true);

  -- Fetch configuration
  SELECT value INTO v_supabase_url FROM app_settings WHERE key = 'supabase_url';
  SELECT value INTO v_service_key FROM app_settings WHERE key = 'service_role_key';

  IF v_supabase_url IS NULL THEN
    v_supabase_url := current_setting('app.supabase_url', true);
  END IF;

  IF v_service_key IS NULL OR v_service_key = 'SET_VIA_DASHBOARD' THEN
    v_service_key := current_setting('app.service_role_key', true);
  END IF;

  v_service_key_ready := v_service_key IS NOT NULL AND v_service_key != 'SET_VIA_DASHBOARD';

  -- Log configuration state
  INSERT INTO trigger_audit_log (job_id, event_type, details, success)
  VALUES (
    NEW.id,
    'config_loaded',
    jsonb_build_object(
      'supabase_url_present', v_supabase_url IS NOT NULL,
      'service_key_present', v_service_key_ready
    ),
    (v_supabase_url IS NOT NULL) AND v_service_key_ready
  );

  IF v_supabase_url IS NULL OR NOT v_service_key_ready THEN
    INSERT INTO trigger_audit_log (job_id, event_type, details, success)
    VALUES (
      NEW.id,
      'config_missing',
      jsonb_build_object(
        'supabase_url', v_supabase_url,
        'service_key_ready', v_service_key_ready
      ),
      false
    );

    RAISE WARNING 'Cannot trigger worker: Supabase URL or service key not configured';
    RETURN NEW;
  END IF;

  -- Invoke worker Edge Function and capture pg_net request id
  SELECT net.http_post(
    url := v_supabase_url || '/functions/v1/process-generation-jobs',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_service_key,
      'Content-Type', 'application/json'
    ),
    body := jsonb_build_object(
      'triggered_by', 'database_trigger',
      'job_id', NEW.id,
      'trigger_token', v_trigger_token
    )::text
  ) INTO v_request_id;

  INSERT INTO trigger_audit_log (job_id, event_type, details, success)
  VALUES (
    NEW.id,
    'http_post_attempt',
    jsonb_build_object(
      'request_id', v_request_id,
      'url', v_supabase_url || '/functions/v1/process-generation-jobs',
      'trigger_token', v_trigger_token
    ),
    v_request_id IS NOT NULL
  );

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    INSERT INTO trigger_audit_log (job_id, event_type, details, success)
    VALUES (
      NEW.id,
      'error',
      jsonb_build_object(
        'sqlstate', SQLSTATE,
        'sqlerrm', SQLERRM,
        'sqlerrd', SQLERRD
      ),
      false
    );

    RAISE WARNING 'Failed to trigger worker: %', SQLERRM;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION trigger_process_generation_job IS 'Triggers the process-generation-jobs Edge Function immediately when a job is inserted, with full audit logging and correlation tokens';










