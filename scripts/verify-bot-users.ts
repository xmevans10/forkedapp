
import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';

dotenv.config();
// Also try loading from .env.local if available (for local dev)
dotenv.config({ path: '.env.local' });

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const BOT_IDS = {
  FORKED: 'facbfa0d-60b0-43c2-8fb2-28d8192f5670',
  MARCO: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  SOFIA: 'b2c3d4e5-f6a7-8901-bcde-f23456789012',
  CARLOS: 'c3d4e5f6-a7b8-9012-cdef-345678901234',
  EMMA: 'd4e5f6a7-b8c9-0123-def0-456789012345',
  JAMES: 'e5f6a7b8-c9d0-1234-ef01-567890123456',
};

async function checkBotUsers() {
  console.log('Checking bot users in public.users table...');

  const ids = Object.values(BOT_IDS);
  
  const { data: users, error } = await supabase
    .from('users')
    .select('id, username, display_name')
    .in('id', ids);

  if (error) {
    console.error('Error fetching users:', error);
    return;
  }

  const foundIds = new Set(users?.map(u => u.id));

  for (const [name, id] of Object.entries(BOT_IDS)) {
    const user = users?.find(u => u.id === id);
    if (user) {
      console.log(`✅ ${name} (${id}): ${user.display_name} (@${user.username})`);
    } else {
      console.log(`❌ ${name} (${id}): NOT FOUND`);
    }
  }
}

checkBotUsers();

