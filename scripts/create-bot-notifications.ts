/**
 * Create Notifications for Bot Actions
 * Creates follow and like notifications for existing bot follows and likes
 */

import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();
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

// Bot IDs from setup-bot-users.ts
const BOT_IDS = [
    'facbfa0d-60b0-43c2-8fb2-28d8192f5670', // forkedbot
    'a1b2c3d4-e5f6-7890-abcd-ef1234567890', // marcorossi_italian
    'b2c3d4e5-f6a7-8901-bcde-f23456789012', // sofia_chen_chef
    'c3d4e5f6-a7b8-9012-cdef-345678901234', // carlos_mendez_cooks
    'd4e5f6a7-b8c9-0123-def0-456789012345', // emma_mediterranean
    'e5f6a7b8-c9d0-1234-ef01-567890123456', // james_bbq_grill
];

/**
 * Create follow notifications for a user
 */
async function createFollowNotifications(targetUserId: string): Promise<number> {
    let created = 0;

    for (const botId of BOT_IDS) {
        try {
            // Check if follow exists
            const { data: follow } = await supabase
                .from('follows')
                .select('id, created_at')
                .eq('follower_id', botId)
                .eq('following_id', targetUserId)
                .single();

            if (!follow) {
                console.log(`   - Bot ${botId} is not following user`);
                continue;
            }

            // Check if notification already exists
            const { data: existingNotification } = await supabase
                .from('notifications')
                .select('id')
                .eq('user_id', targetUserId)
                .eq('type', 'follow')
                .eq('actor_id', botId)
                .single();

            if (existingNotification) {
                console.log(`   - Follow notification already exists for bot ${botId}`);
                continue;
            }

            // Create notification
            const { error } = await supabase
                .from('notifications')
                .insert({
                    user_id: targetUserId,
                    type: 'follow',
                    actor_id: botId,
                    created_at: follow.created_at, // Use the same timestamp as the follow
                });

            if (error) {
                console.error(`   ❌ Error creating follow notification for bot ${botId}:`, error.message);
            } else {
                console.log(`   ✅ Created follow notification for bot ${botId}`);
                created++;
            }
        } catch (error) {
            console.error(`   ❌ Unexpected error for bot ${botId}:`, error);
        }
    }

    return created;
}

/**
 * Create like notifications for a user's recipes
 */
async function createLikeNotifications(targetUserId: string): Promise<number> {
    let created = 0;

    // Get all recipes by the target user
    const { data: recipes, error: recipesError } = await supabase
        .from('recipes')
        .select('id')
        .eq('user_id', targetUserId);

    if (recipesError) {
        console.error(`❌ Error fetching recipes:`, recipesError.message);
        return 0;
    }

    if (!recipes || recipes.length === 0) {
        console.log('   ℹ️  No recipes found');
        return 0;
    }

    const recipeIds = recipes.map(r => r.id);
    console.log(`   📚 Found ${recipeIds.length} recipes`);

    // Get all likes from bots on these recipes
    const { data: likes, error: likesError } = await supabase
        .from('likes')
        .select('id, recipe_id, user_id, created_at')
        .in('recipe_id', recipeIds)
        .in('user_id', BOT_IDS);

    if (likesError) {
        console.error(`❌ Error fetching likes:`, likesError.message);
        return 0;
    }

    if (!likes || likes.length === 0) {
        console.log('   ℹ️  No bot likes found');
        return 0;
    }

    console.log(`   ❤️  Found ${likes.length} bot likes`);

    // Create notifications for each like
    for (const like of likes) {
        try {
            // Check if notification already exists
            const { data: existingNotification } = await supabase
                .from('notifications')
                .select('id')
                .eq('user_id', targetUserId)
                .eq('type', 'like')
                .eq('actor_id', like.user_id)
                .eq('recipe_id', like.recipe_id)
                .single();

            if (existingNotification) {
                continue; // Skip if already exists
            }

            // Create notification
            const { error } = await supabase
                .from('notifications')
                .insert({
                    user_id: targetUserId,
                    type: 'like',
                    actor_id: like.user_id,
                    recipe_id: like.recipe_id,
                    created_at: like.created_at, // Use the same timestamp as the like
                });

            if (error) {
                console.error(`   ❌ Error creating like notification:`, error.message);
            } else {
                created++;
            }
        } catch (error) {
            console.error(`   ❌ Unexpected error:`, error);
        }
    }

    console.log(`   ✅ Created ${created} like notifications`);
    return created;
}

/**
 * Main function
 */
async function main() {
    const targetUsername = process.argv[2] || 'xmevans10';

    console.log(`🔔 Creating Notifications for Bot Actions`);
    console.log(`Target user: ${targetUsername}\n`);

    // Get target user ID
    console.log(`📍 Looking up user ${targetUsername}...`);
    const { data: user, error: userError } = await supabase
        .from('users')
        .select('id')
        .eq('username', targetUsername)
        .single();

    if (userError || !user) {
        console.error(`❌ User ${targetUsername} not found`);
        process.exit(1);
    }

    const targetUserId = user.id;
    console.log(`✅ Found user: ${targetUserId}\n`);

    // Create follow notifications
    console.log(`👥 Creating follow notifications...`);
    const followNotificationsCreated = await createFollowNotifications(targetUserId);
    console.log(`✅ Created ${followNotificationsCreated} follow notifications\n`);

    // Create like notifications
    console.log(`❤️  Creating like notifications...`);
    const likeNotificationsCreated = await createLikeNotifications(targetUserId);
    console.log(`✅ Created ${likeNotificationsCreated} like notifications\n`);

    const totalCreated = followNotificationsCreated + likeNotificationsCreated;
    console.log(`\n✨ Complete! Created ${totalCreated} total notifications for ${targetUsername}.`);
}

main();
