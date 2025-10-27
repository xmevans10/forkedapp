/**
 * Usage analytics types
 */

import { UUID, Timestamp } from './database';

export type UsageEventType = 'recipe_generated' | 'image_generated' | 'image_regenerated';

// Usage log record
export interface UsageLog {
  id: UUID;
  user_id: UUID;
  event_type: UsageEventType;
  model_name: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  cost_usd: number | null;
  metadata: Record<string, any>;
  created_at: Timestamp;
}

export interface UsageLogInsert extends Omit<UsageLog, 'id' | 'created_at'> {}

