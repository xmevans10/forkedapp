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

async function listLemonGarlicRecipes() {
    console.log('🔍 Searching for "Lemon-Garlic" recipes...');

    const { data: recipes, error } = await supabase
        .from('recipes')
        .select('id, title')
        .ilike('title', 'Lemon-Garlic%');

    if (error) {
        console.error('❌ Error fetching recipes:', error);
        return;
    }

    if (!recipes || recipes.length === 0) {
        console.log('✅ No "Lemon-Garlic" recipes found.');
        return;
    }

    console.log(`Found ${recipes.length} "Lemon-Garlic" recipes. Deleting...`);

    const recipeIds = recipes.map(r => r.id);

    // Delete logs first
    const { error: logDeleteError } = await supabase
        .from('bot_generation_log')
        .delete()
        .in('recipe_id', recipeIds);

    if (logDeleteError) {
        console.error('❌ Error deleting logs:', logDeleteError);
    }

    // Delete recipes
    const { error: deleteError } = await supabase
        .from('recipes')
        .delete()
        .in('id', recipeIds);

    if (deleteError) {
        console.error('❌ Error deleting recipes:', deleteError);
    } else {
        console.log(`✅ Successfully deleted ${recipes.length} recipes.`);
    }
}

listLemonGarlicRecipes();
