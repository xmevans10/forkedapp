
import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();
// Also try loading from .env.local if available (for local dev)
dotenv.config({ path: '.env.local' });

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  console.error('Please ensure these are set in your environment variables or .env file.');
  process.exit(1);
}

// Create Supabase admin client
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

const BOTS = [
  {
    id: 'facbfa0d-60b0-43c2-8fb2-28d8192f5670',
    email: 'forked-bot@forked.app',
    username: 'forkedbot',
    display_name: 'Forked Bot',
    bio: 'Your AI sous-chef sharing creative recipes from around the world 🤖',
  },
  {
    id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    email: 'marco-bot@forked.app',
    username: 'marcorossi_italian',
    display_name: 'Marco Rossi',
    bio: "Passionate Italian chef sharing authentic recipes from Nonna's kitchen 🇮🇹",
  },
  {
    id: 'b2c3d4e5-f6a7-8901-bcde-f23456789012',
    email: 'sofia-bot@forked.app',
    username: 'sofia_chen_chef',
    display_name: 'Sofia Chen',
    bio: 'Chef blending traditional Asian flavors with modern techniques 🥢',
  },
  {
    id: 'c3d4e5f6-a7b8-9012-cdef-345678901234',
    email: 'carlos-bot@forked.app',
    username: 'carlos_mendez_cooks',
    display_name: 'Carlos Mendez',
    bio: 'Bringing vibrant Latin American flavors to your kitchen 🌮',
  },
  {
    id: 'd4e5f6a7-b8c9-0123-def0-456789012345',
    email: 'emma-bot@forked.app',
    username: 'emma_mediterranean',
    display_name: 'Emma Thompson',
    bio: 'Wholesome Mediterranean recipes for a balanced life 🥗',
  },
  {
    id: 'e5f6a7b8-c9d0-1234-ef01-567890123456',
    email: 'james-bot@forked.app',
    username: 'james_bbq_grill',
    display_name: 'James Mitchell',
    bio: 'Master of the grill, smoke, and fire 🔥',
  },
];

async function setupBotUsers() {
  console.log('🤖 Setting up bot users...');
  console.log(`Found ${BOTS.length} bots to configure.`);

  for (const bot of BOTS) {
    console.log(`\nProcessing ${bot.display_name} (${bot.id})...`);

    try {
      // 1. Check if Auth User exists
      const { data: authUser, error: authError } = await supabase.auth.admin.getUserById(bot.id);

      if (authError && authError.message !== 'User not found') {
        // If user not found, error might be raised or data is null depending on version
        // Usually getUserById throws if not found? No, returns error.
        console.log(`   - User check result: ${authError.message}`);
      }

      let userId = bot.id;

      if (!authUser || !authUser.user) {
        console.log('   - Auth user does not exist. Creating...');
        const { data: newUser, error: createError } = await supabase.auth.admin.createUser({
          email: bot.email,
          password: 'bot-secure-password-' + Math.random().toString(36).slice(2),
          email_confirm: true,
          user_metadata: {
            username: bot.username,
            display_name: bot.display_name,
            bio: bot.bio,
          },
        });

        if (createError) {
          console.error(`   ❌ Failed to create auth user: ${createError.message}`);
          continue;
        }
        userId = newUser?.user?.id ?? userId;
        console.log('   ✅ Auth user created.');
      } else {
        console.log('   - Auth user already exists.');
        userId = authUser.user.id;
        // Optionally update metadata
        await supabase.auth.admin.updateUserById(userId, {
          user_metadata: {
            username: bot.username,
            display_name: bot.display_name,
            bio: bot.bio,
          }
        });
        console.log('   - Auth metadata updated.');
      }

      // 2. Ensure Public Profile exists
      // Insert/Update public.users
      const { error: profileError } = await supabase
        .from('users')
        .upsert({
          id: userId,
          username: bot.username,
          display_name: bot.display_name,
          bio: bot.bio,
          has_completed_onboarding: true,
          updated_at: new Date().toISOString(),
        });

      if (profileError) {
        console.error(`   ❌ Failed to upsert public profile: ${profileError.message}`);
      } else {
        console.log('   ✅ Public profile synced.');
      }

    } catch (err) {
      console.error(`   ❌ Unexpected error for ${bot.display_name}:`, err);
    }
  }

  console.log('\n✨ Bot setup complete!');
}

setupBotUsers();









