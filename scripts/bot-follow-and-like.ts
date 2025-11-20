/**
 * Bot Follow and Like Script
 * Makes all bot accounts follow a specific user and like all their posts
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
 * Get user ID by username
 */
async function getUserIdByUsername(username: string): Promise<string | null> {
    const { data, error } = await supabase
        .from('users')
        .select('id')
        .eq('username', username)
        .single();

    if (error) {
        console.error(`❌ Error fetching user ${username}:`, error.message);
        return null;
    }

    return data?.id || null;
}

/**
 * Make a bot follow a user
 */
async function followUser(botId: string, targetUserId: string): Promise<boolean> {
    try {
        // Check if already following
        const { data: existingFollow } = await supabase
            .from('follows')
            .select('id')
            .eq('follower_id', botId)
            .eq('following_id', targetUserId)
            .single();

        if (existingFollow) {
            console.log('   - Already following');
            return true;
        }

        // Create follow relationship
        const { error } = await supabase
            .from('follows')
            .insert({
                follower_id: botId,
                following_id: targetUserId,
            });

        if (error) {
            console.error(`   ❌ Error creating follow:`, error.message);
            return false;
        }

        console.log('   ✅ Follow created');
        return true;
    } catch (error) {
        console.error('   ❌ Unexpected error:', error);
        return false;
    }
}

/**
 * Get all recipes by a user
 */
async function getUserRecipes(userId: string): Promise<string[]> {
    const { data, error } = await supabase
        .from('recipes')
        .select('id')
        .eq('user_id', userId);

    if (error) {
        console.error(`❌ Error fetching recipes:`, error.message);
        return [];
    }

    return data?.map(r => r.id) || [];
}

/**
 * Like a recipe as a bot
 */
async function likeRecipe(botId: string, recipeId: string): Promise<boolean> {
    try {
        // Check if already liked
        const { data: existingLike } = await supabase
            .from('likes')
            .select('id')
            .eq('user_id', botId)
            .eq('recipe_id', recipeId)
            .single();

        if (existingLike) {
            return true; // Already liked
        }

        // Create like
        const { error } = await supabase
            .from('likes')
            .insert({
                user_id: botId,
                recipe_id: recipeId,
            });

        if (error) {
            console.error(`   ❌ Error creating like:`, error.message);
            return false;
        }

        return true;
    } catch (error) {
        console.error('   ❌ Unexpected error:', error);
        return false;
    }
}

/**
 * Main function
 */
async function main() {
    const targetUsername = process.argv[2] || 'xmevans10';

    console.log(`🤖 Bot Follow and Like Script`);
    console.log(`Target user: ${targetUsername}\n`);

    // Get target user ID
    console.log(`📍 Looking up user ${targetUsername}...`);
    const targetUserId = await getUserIdByUsername(targetUsername);

    if (!targetUserId) {
        console.error(`❌ User ${targetUsername} not found`);
        process.exit(1);
    }

    console.log(`✅ Found user: ${targetUserId}\n`);

    // Get all recipes by target user
    console.log(`📚 Fetching recipes by ${targetUsername}...`);
    const recipeIds = await getUserRecipes(targetUserId);
    console.log(`✅ Found ${recipeIds.length} recipes\n`);

    // Process each bot
    for (const botId of BOT_IDS) {
        console.log(`\n🤖 Processing bot ${botId}...`);

        // Make bot follow the user
        console.log(`   📍 Creating follow relationship...`);
        await followUser(botId, targetUserId);

        // Like all recipes
        if (recipeIds.length > 0) {
            console.log(`   ❤️  Liking ${recipeIds.length} recipes...`);
            let likedCount = 0;

            for (const recipeId of recipeIds) {
                const success = await likeRecipe(botId, recipeId);
                if (success) {
                    likedCount++;
                }
            }

            console.log(`   ✅ Liked ${likedCount}/${recipeIds.length} recipes`);
        } else {
            console.log(`   ℹ️  No recipes to like`);
        }
    }

    console.log(`\n✨ Complete! All ${BOT_IDS.length} bots now follow ${targetUsername} and have liked all their posts.`);
}

main();
