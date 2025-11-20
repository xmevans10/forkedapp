-- Add additional telemetry for bot generation attempts
alter table public.bot_generation_log
  add column if not exists full_prompt text,
  add column if not exists raw_response text,
  add column if not exists error_details jsonb;

comment on column public.bot_generation_log.full_prompt is 'Full prompt string sent to Gemini for this generation';
comment on column public.bot_generation_log.raw_response is 'Raw response text returned from Gemini before parsing';
comment on column public.bot_generation_log.error_details is 'JSON metadata about validation errors, duplicate detection, or other failures';
