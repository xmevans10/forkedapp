-- Add function to reset stuck jobs that are in processing state for too long
-- This handles cases where the worker crashes while processing a job

CREATE OR REPLACE FUNCTION reset_stuck_generation_jobs()
RETURNS TABLE (
  reset_count INT
) AS $$
DECLARE
  v_reset_count INT;
BEGIN
  -- Reset jobs that have been in 'processing' state for more than 5 minutes
  -- These are likely stuck due to worker crashes or network issues
  UPDATE generation_jobs
  SET 
    status = 'pending',
    retry_count = retry_count + 1,
    next_retry_at = NOW() + (POWER(2, retry_count + 1) || ' seconds')::INTERVAL,
    metadata = jsonb_set(
      COALESCE(metadata, '{}'::jsonb),
      '{reset_reason}',
      '"stuck_in_processing"'::jsonb
    ),
    updated_at = NOW()
  WHERE status = 'processing'
    AND updated_at < NOW() - INTERVAL '5 minutes'
    AND retry_count < max_retries;

  GET DIAGNOSTICS v_reset_count = ROW_COUNT;

  -- Mark jobs that have exceeded max retries as failed
  UPDATE generation_jobs
  SET 
    status = 'failed',
    error = 'Job stuck in processing state and exceeded max retries',
    completed_at = NOW(),
    updated_at = NOW()
  WHERE status = 'processing'
    AND updated_at < NOW() - INTERVAL '5 minutes'
    AND retry_count >= max_retries;

  RETURN QUERY SELECT v_reset_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION reset_stuck_generation_jobs IS 'Resets jobs stuck in processing state for more than 5 minutes, handles worker crashes';

-- Optionally schedule this to run periodically via cron
-- SELECT cron.schedule('reset-stuck-jobs', '*/5 * * * *', 'SELECT reset_stuck_generation_jobs();');
