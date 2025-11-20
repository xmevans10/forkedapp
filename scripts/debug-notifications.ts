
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

async function main() {
    const username = process.argv[2] || 'xmevans10';
    console.log(`🔍 Debugging notifications for user: ${username}`);

    // 1. Get User ID
    const { data: user, error: userError } = await supabase
        .from('users')
        .select('id')
        .eq('username', username)
        .single();

    if (userError || !user) {
        console.error('❌ User not found:', userError?.message);
        return;
    }
    console.log(`✅ User ID: ${user.id}`);

    // 2. Check Raw Table Count
    const { count, error: countError } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id);

    if (countError) {
        console.error('❌ Error counting notifications:', countError.message);
    } else {
        console.log(`📊 Raw Table Count: ${count} notifications found in DB`);
    }

    // 3. Test RPC Call
    console.log('\n🔄 Testing get_notifications RPC...');
    const { data: rpcData, error: rpcError } = await supabase
        .rpc('get_notifications', {
            p_user_id: user.id,
            p_limit: 5,
            p_offset: 0
        });

    if (rpcError) {
        console.error('❌ RPC Error:', rpcError.message);
        console.error('   Details:', rpcError.details);
        console.error('   Hint:', rpcError.hint);
    } else {
        console.log(`✅ RPC returned ${rpcData?.length || 0} items`);
        if (rpcData && rpcData.length > 0) {
            console.log('   First item sample:', JSON.stringify(rpcData[0], null, 2));
        } else {
            console.log('   ⚠️ RPC returned empty array despite raw count being', count);
        }
    }
}

main();
