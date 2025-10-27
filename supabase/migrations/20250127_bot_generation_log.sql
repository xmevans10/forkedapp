-- Create bot_generation_log table for tracking bot recipe generations
-- This enables cooldown tracking and duplicate prevention

CREATE TABLE bot_generation_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  recipe_title TEXT NOT NULL,
  prompt TEXT,
  style TEXT,
  dietary_tags TEXT[],
  recipe_id UUID REFERENCES recipes(id),
  user_id UUID REFERENCES users(id)
);

-- Add index for efficient cooldown queries
CREATE INDEX idx_bot_generation_log_generated_at ON bot_generation_log(generated_at);
CREATE INDEX idx_bot_generation_log_user_id ON bot_generation_log(user_id);

-- Add RLS policy for bot user access
ALTER TABLE bot_generation_log ENABLE ROW LEVEL SECURITY;

-- Allow bot user to insert and read their own logs
CREATE POLICY "Bot can manage own generation logs" ON bot_generation_log
  FOR ALL USING (user_id = 'facbfa0d-60b0-43c2-8fb2-28d8192f5670'::uuid);
