
import postgres from 'postgres';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();
dotenv.config({ path: '.env.local' });

const DB_URL = process.env.DATABASE_URL || 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';

async function main() {
    console.log('🔄 Connecting to database to reload schema cache...');

    const sql = postgres(DB_URL);

    try {
        console.log('🚀 Sending NOTIFY pgrst, "reload"...');
        await sql.notify('pgrst', 'reload');
        console.log('✅ Reload signal sent!');

    } catch (error) {
        console.error('❌ Error reloading schema:', error);
    } finally {
        await sql.end();
    }
}

main();
