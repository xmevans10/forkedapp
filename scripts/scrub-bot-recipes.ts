import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables
dotenv.config({ path: path.resolve(__dirname, '../.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
    console.error('❌ Missing required environment variables (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// Bot IDs to scrub
const BOT_IDS = [
    'facbfa0d-60b0-43c2-8fb2-28d8192f5670', // Forked Bot
    'a1b2c3d4-e5f6-7890-abcd-ef1234567890', // Marco
    'b2c3d4e5-f6a7-8901-bcde-f23456789012', // Sofia
    'c3d4e5f6-a7b8-9012-cdef-345678901234', // Carlos
    'd4e5f6a7-b8c9-0123-def0-456789012345', // Emma
    'e5f6a7b8-c9d0-1234-ef01-567890123456', // James
];

async function scrubDuplicates() {
    console.log('🧹 Starting bot recipe scrub...');

    // 1. Fetch all recipes from bot users
    const { data: recipes, error } = await supabase
        .from('recipes')
        .select('id, title, user_id, created_at')
        .in('user_id', BOT_IDS)
        .order('created_at', { ascending: true }); // Oldest first

    if (error) {
        console.error('❌ Error fetching recipes:', error);
        return;
    }

    console.log(`Found ${recipes.length} total bot recipes.`);

    // 2. Group by similarity (Fuzzy Match)
    const processedIds = new Set<string>();
    const recipesToDelete: string[] = [];

    // Helper for Jaccard Similarity
    const getWords = (str: string) => new Set(str.toLowerCase().replace(/[^\w\s]/g, '').split(/\s+/).filter(w => w.length > 2));
    const calculateSimilarity = (str1: string, str2: string) => {
        const set1 = getWords(str1);
        const set2 = getWords(str2);
        const intersection = new Set([...set1].filter(x => set2.has(x)));
        const union = new Set([...set1, ...set2]);
        return intersection.size / union.size;
    };

    for (let i = 0; i < recipes.length; i++) {
        const current = recipes[i];
        if (processedIds.has(current.id)) continue;

        processedIds.add(current.id);

        for (let j = i + 1; j < recipes.length; j++) {
            const compare = recipes[j];
            if (processedIds.has(compare.id)) continue;

            // Check similarity
            const similarity = calculateSimilarity(current.title, compare.title);

            // Threshold 0.6 (60% overlap) catches "Lemon-Garlic Salmon" vs "Lemon-Garlic Roasted Salmon"
            if (similarity > 0.6) {
                console.log(`⚠️ Fuzzy duplicate found:`);
                console.log(`   Original: "${current.title}" (ID: ${current.id})`);
                console.log(`   Duplicate: "${compare.title}" (ID: ${compare.id}) - Score: ${similarity.toFixed(2)}`);

                recipesToDelete.push(compare.id);
                processedIds.add(compare.id); // Mark as processed so we don't check it again
            }
        }
    }

    console.log(`\nFound ${recipesToDelete.length} duplicates to delete.`);

    if (recipesToDelete.length === 0) {
        console.log('✅ No duplicates found.');
        return;
    }

    // 3. Delete duplicates
    // Process in batches of 50
    const batchSize = 50;
    for (let i = 0; i < recipesToDelete.length; i += batchSize) {
        const batch = recipesToDelete.slice(i, i + batchSize);
        console.log(`Deleting batch ${i / batchSize + 1}... (${batch.length} recipes)`);

        // Delete from bot_generation_log first
        const { error: logDeleteError } = await supabase
            .from('bot_generation_log')
            .delete()
            .in('recipe_id', batch);

        if (logDeleteError) {
            console.error('❌ Error deleting logs for batch:', logDeleteError);
            continue; // Skip recipe deletion if log deletion fails
        }

        const { error: deleteError } = await supabase
            .from('recipes')
            .delete()
            .in('id', batch);

        if (deleteError) {
            console.error('❌ Error deleting batch:', deleteError);
        } else {
            console.log('✅ Batch deleted successfully.');
        }
    }

    console.log('\n✨ Scrub completed!');
}

scrubDuplicates();
