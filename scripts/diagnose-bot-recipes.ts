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

const BOT_IDS = {
  FORKED: 'facbfa0d-60b0-43c2-8fb2-28d8192f5670',
  MARCO: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  SOFIA: 'b2c3d4e5-f6a7-8901-bcde-f23456789012',
  CARLOS: 'c3d4e5f6-a7b8-9012-cdef-345678901234',
  EMMA: 'd4e5f6a7-b8c9-0123-def0-456789012345',
  JAMES: 'e5f6a7b8-c9d0-1234-ef01-567890123456',
};

const BOT_NAMES: Record<string, string> = {
  'facbfa0d-60b0-43c2-8fb2-28d8192f5670': 'Forked Bot',
  'a1b2c3d4-e5f6-7890-abcd-ef1234567890': 'Marco Rossi',
  'b2c3d4e5-f6a7-8901-bcde-f23456789012': 'Sofia Chen',
  'c3d4e5f6-a7b8-9012-cdef-345678901234': 'Carlos Mendez',
  'd4e5f6a7-b8c9-0123-def0-456789012345': 'Emma Thompson',
  'e5f6a7b8-c9d0-1234-ef01-567890123456': 'James Mitchell',
};

async function diagnoseBotRecipes() {
  console.log('🔍 Diagnosing bot recipe attribution...\n');

  // Get the last 20 recipes from bot_generation_log
  const { data: logs, error: logsError } = await supabase
    .from('bot_generation_log')
    .select('user_id, recipe_title, generated_at, recipe_id')
    .order('generated_at', { ascending: false })
    .limit(20);

  if (logsError) {
    console.error('❌ Error fetching bot generation logs:', logsError);
    return;
  }

  console.log('📊 Last 20 bot-generated recipes:\n');

  const attributionIssues: string[] = [];

  for (const log of logs || []) {
    const botName = BOT_NAMES[log.user_id] || `Unknown Bot (${log.user_id})`;

    // Check if the user_id matches expected bot IDs
    const expectedBotId = Object.values(BOT_IDS).includes(log.user_id);
    const status = expectedBotId ? '✅' : '❌';

    if (!expectedBotId) {
      attributionIssues.push(`${botName}: ${log.recipe_title}`);
    }

    console.log(`${status} ${botName}: "${log.recipe_title}" (${log.generated_at})`);
  }

  console.log('\n🔍 Attribution Analysis:');
  if (attributionIssues.length > 0) {
    console.log('❌ Found attribution issues:');
    attributionIssues.forEach(issue => console.log(`   - ${issue}`));
  } else {
    console.log('✅ All recent recipes correctly attributed to bot users');
  }

  // Also check recent recipes directly
  console.log('\n📋 Checking recent recipes by user_id:');
  const { data: recipes, error: recipesError } = await supabase
    .from('recipes')
    .select('id, title, user_id, created_at')
    .in('user_id', Object.values(BOT_IDS))
    .order('created_at', { ascending: false })
    .limit(10);

  if (recipesError) {
    console.error('❌ Error fetching recipes:', recipesError);
    return;
  }

  console.log('Recent bot recipes:');
  for (const recipe of recipes || []) {
    const botName = BOT_NAMES[recipe.user_id] || `Unknown (${recipe.user_id})`;
    console.log(`   ${botName}: "${recipe.title}"`);
  }
}

diagnoseBotRecipes();
