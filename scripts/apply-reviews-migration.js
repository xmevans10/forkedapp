#!/usr/bin/env node

/**
 * Apply reviews table migration directly to Supabase database
 * This script reads the SQL file and applies it to the database
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

// Load environment variables
require('dotenv').config({ path: '.env.local' });

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    console.error('❌ Missing required environment variables');
    console.error('   Required: EXPO_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY');
    process.exit(1);
}

// Extract project ref from URL
const projectRef = SUPABASE_URL.match(/https:\/\/([^.]+)\.supabase\.co/)?.[1];
if (!projectRef) {
    console.error('❌ Could not extract project reference from URL');
    process.exit(1);
}

console.log(`📋 Applying migration to project: ${projectRef}`);

// Read the migration file
const migrationPath = path.join(__dirname, '../supabase/migrations/20251118100000_create_reviews_table.sql');
const sql = fs.readFileSync(migrationPath, 'utf8');

console.log('📄 Migration file loaded');
console.log('🚀 Executing SQL via Supabase Management API...\n');

// Use Supabase SQL endpoint to execute the migration
const url = `https://${projectRef}.supabase.co/rest/v1/rpc/exec_sql`;

const postData = JSON.stringify({
    query: sql
});

const options = {
    hostname: `${projectRef}.supabase.co`,
    port: 443,
    path: '/rest/v1/rpc/exec_sql',
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'apikey': SERVICE_ROLE_KEY,
        'Authorization': `Bearer ${SERVICE_ROLE_KEY}`,
        'Content-Length': Buffer.byteLength(postData)
    }
};

const req = https.request(options, (res) => {
    let data = '';

    res.on('data', (chunk) => {
        data += chunk;
    });

    res.on('end', () => {
        if (res.statusCode === 200 || res.statusCode === 204) {
            console.log('✅ Migration applied successfully!');
            console.log('\n📊 What was created:');
            console.log('   ✓ reviews table');
            console.log('   ✓ RLS policies for reviews');
            console.log('   ✓ get_recipe_reviews_summary() function');
            console.log('   ✓ get_recipe_reviews() function');
            console.log('\n🎉 Users can now submit recipe reviews in the app!');

            // Now verify the table exists
            verifyTable();
        } else if (res.statusCode === 404) {
            console.error('❌ The exec_sql RPC function does not exist.');
            console.log('\n💡 Alternative approach needed. Please run this SQL manually in the Supabase dashboard:');
            console.log('   https://supabase.com/dashboard/project/' + projectRef + '/sql/new');
            console.log('\nSQL to run:');
            console.log('─'.repeat(60));
            console.log(sql);
            console.log('─'.repeat(60));
            process.exit(1);
        } else {
            console.error(`❌ Migration failed with status ${res.statusCode}`);
            console.error('Response:', data);
            process.exit(1);
        }
    });
});

req.on('error', (error) => {
    console.error('❌ Request failed:', error.message);
    process.exit(1);
});

req.write(postData);
req.end();

function verifyTable() {
    console.log('\n🔍 Verifying reviews table...');

    const verifyOptions = {
        hostname: `${projectRef}.supabase.co`,
        port: 443,
        path: '/rest/v1/reviews?select=id&limit=0',
        method: 'GET',
        headers: {
            'apikey': SERVICE_ROLE_KEY,
            'Authorization': `Bearer ${SERVICE_ROLE_KEY}`
        }
    };

    const verifyReq = https.request(verifyOptions, (res) => {
        if (res.statusCode === 200) {
            console.log('✅ Reviews table is accessible and ready to use!');
            process.exit(0);
        } else {
            console.log(`⚠️  Table verification returned status ${res.statusCode}`);
            console.log('   The migration may have been applied, but table access needs verification');
            console.log('   Please check the Supabase dashboard to confirm');
            process.exit(0);
        }
    });

    verifyReq.on('error', (error) => {
        console.error('⚠️  Could not verify table:', error.message);
        process.exit(0);
    });

    verifyReq.end();
}
