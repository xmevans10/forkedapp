
import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();
dotenv.config({ path: '.env.local' });

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error('❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
    process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

// Bot IDs from constants/botConfig.ts
const BOTS = [
    'facbfa0d-60b0-43c2-8fb2-28d8192f5670', // Forked Bot
    // We'll fetch others dynamically if needed, or just use this one and maybe some others if we can find them
];

async function main() {
    const username = process.argv[2] || 'xmevans10';
    console.log(`🚀 Sending test likes to user: ${username}`);

    // 1. Get Target User
    const { data: user, error: userError } = await supabase
        .from('users')
        .select('id')
        .eq('username', username)
        .single();

    if (userError || !user) {
        console.error('❌ User not found:', userError?.message);
        return;
    }
    console.log(`✅ Target User ID: ${user.id}`);

    // 2. Get User's Recipes
    const { data: recipes, error: recipesError } = await supabase
        .from('recipes')
        .select('id, title')
        .eq('user_id', user.id)
        .limit(5);

    if (recipesError || !recipes || recipes.length === 0) {
        console.error('❌ No recipes found for user:', recipesError?.message);
        return;
    }
    console.log(`✅ Found ${recipes.length} recipes`);

    // 3. Get Bot Users (Active ones)
    const { data: bots, error: botsError } = await supabase
        .from('users')
        .select('id, username')
        .neq('id', user.id) // Don't like own recipes
        .limit(3); // Get 3 random users (likely bots if local)

    if (botsError || !bots || bots.length === 0) {
        console.error('❌ No bot users found');
        return;
    }
    console.log(`✅ Found ${bots.length} potential likers: ${bots.map(b => b.username).join(', ')}`);

    // 4. Create Likes and Notifications
    let count = 0;
    for (const recipe of recipes) {
        // Pick a random bot
        const bot = bots[Math.floor(Math.random() * bots.length)];

        // Check if already liked
        const { data: existingLike } = await supabase
            .from('likes')
            .select('id')
            .eq('recipe_id', recipe.id)
            .eq('user_id', bot.id)
            .single();

        if (!existingLike) {
            console.log(`❤️  ${bot.username} liking "${recipe.title}"...`);

            // Insert Like
            const { error: likeError } = await supabase
                .from('likes')
                .insert({
                    user_id: bot.id,
                    recipe_id: recipe.id
                });

            if (likeError) {
                console.error('   ❌ Like failed:', likeError.message);
                continue;
            }

            // Insert Notification
            const { error: notifError } = await supabase
                .from('notifications')
                .insert({
                    user_id: user.id,
                    actor_id: bot.id,
                    type: 'like',
                    recipe_id: recipe.id,
                    is_read: false
                });

            if (notifError) {
                console.error('   ❌ Notification failed:', notifError.message);
            } else {
                console.log('   ✅ Notification sent!');
                count++;
            }
        } else {
            console.log(`   ⚠️  Already liked: "${recipe.title}" by ${bot.username}`);
        }
    }

    console.log(`\n🎉 Sent ${count} new likes/notifications!`);
}

main();
