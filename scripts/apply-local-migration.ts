
import postgres from 'postgres';
import fs from 'fs';
import path from 'path';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();
dotenv.config({ path: '.env.local' });

// Get DB URL from env or construct it for local dev
// Default local Supabase DB URL
const DB_URL = process.env.DATABASE_URL || 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';

async function main() {
    console.log('🔄 Connecting to database...');

    const sql = postgres(DB_URL);

    try {
        console.log('📄 Reading migration file...');
        const migrationPath = path.join(process.cwd(), 'supabase/migrations/20251119150000_add_get_notifications_rpc.sql');
        const migrationSql = fs.readFileSync(migrationPath, 'utf8');

        console.log('🚀 Executing migration...');
        await sql.unsafe(migrationSql);

        console.log('✅ Migration applied successfully!');

        // Verify the function exists
        const result = await sql`
      SELECT routine_name 
      FROM information_schema.routines 
      WHERE routine_type = 'FUNCTION' 
      AND routine_schema = 'public' 
      AND routine_name = 'get_notifications';
    `;

        if (result.length > 0) {
            console.log('✅ Verified: get_notifications function exists.');
        } else {
            console.error('❌ Verification failed: Function not found after execution.');
        }

    } catch (error) {
        console.error('❌ Error applying migration:', error);
    } finally {
        await sql.end();
    }
}

main();
