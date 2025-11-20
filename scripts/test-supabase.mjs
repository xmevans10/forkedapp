import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

console.log('URL:', supabaseUrl);
console.log('Key:', supabaseKey ? 'Set' : 'Not set');

const supabase = createClient(supabaseUrl, supabaseKey);

console.log('Testing connection...');
const { data, error, count } = await supabase
    .from('recipes')
    .select('id, title', { count: 'exact' })
    .limit(5);

if (error) {
    console.error('Error:', error);
} else {
    console.log(`Success! Found ${count} total recipes`);
    console.log('Sample recipes:', data);
}
