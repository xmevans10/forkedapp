import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();
dotenv.config({ path: '.env.local' });

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const BOTS = [
  { name: 'FORKED', id: 'facbfa0d-60b0-43c2-8fb2-28d8192f5670', secret: 'BOT_USER_ID_FORKED' },
  { name: 'MARCO', id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', secret: 'BOT_USER_ID_MARCO' },
  { name: 'SOFIA', id: 'b2c3d4e5-f6a7-8901-bcde-f23456789012', secret: 'BOT_USER_ID_SOFIA' },
  { name: 'CARLOS', id: 'c3d4e5f6-a7b8-9012-cdef-345678901234', secret: 'BOT_USER_ID_CARLOS' },
  { name: 'EMMA', id: 'd4e5f6a7-b8c9-0123-def0-456789012345', secret: 'BOT_USER_ID_EMMA' },
  { name: 'JAMES', id: 'e5f6a7b8-c9d0-1234-ef01-567890123456', secret: 'BOT_USER_ID_JAMES' },
];

async function verifyBotUsers() {
  console.log('🔐 GitHub Secrets Configuration for Bot Workflows\n');
  console.log('Copy these secrets to your GitHub repository Settings > Secrets and variables > Actions:\n');

  for (const bot of BOTS) {
    // Verify the user exists in the database
    const { data: user, error } = await supabase
      .from('users')
      .select('id, display_name, username')
      .eq('id', bot.id)
      .single();

    if (error || !user) {
      console.log(`❌ ${bot.secret}: ${bot.id} - NOT FOUND IN DATABASE`);
    } else {
      console.log(`✅ ${bot.secret}: ${bot.id} # ${user.display_name} (@${user.username})`);
    }
  }

  console.log('\n📋 Required GitHub Repository Secrets:');
  console.log('========================================');
  console.log('- EXPO_PUBLIC_SUPABASE_URL: Your Supabase project URL');
  console.log('- SUPABASE_SERVICE_ROLE_KEY: Your Supabase service role key');

  console.log('\n🤖 Bot User ID Secrets:');
  BOTS.forEach(bot => {
    console.log(`- ${bot.secret}: ${bot.id}`);
  });

  console.log('\n🔧 Setup Instructions:');
  console.log('1. Go to your GitHub repository');
  console.log('2. Navigate to Settings > Secrets and variables > Actions');
  console.log('3. Click "New repository secret"');
  console.log('4. Add each secret listed above');
  console.log('5. Run the workflows manually to test');
}

verifyBotUsers();









